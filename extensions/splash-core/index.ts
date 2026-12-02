// Provider/lazy-stream pattern adapted from Armin Ronacher's pi-ds4 (MIT).
import { createProvider, lazyStream, type Model, type ProviderStreams, type StreamOptions } from "@earendil-works/pi-ai";
import { openAICompletionsApi } from "@earendil-works/pi-ai/compat";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createLifecycle } from "./lifecycle.ts";
import { readSettings, serverDir, type SplashModel } from "./catalog.ts";
import { checkUpdates } from "./updates.ts";
import { applyReasoningBudget } from "./budgets.ts";
import { showLogs } from "./log-viewer.ts";
import { requestWorkingStatus } from "./working-status.ts";

const PROVIDER = "splash";
const PLACEHOLDER_URL = "http://127.0.0.1:1/v1";
const extensionDir = dirname(fileURLToPath(import.meta.url));

export default async function (pi: ExtensionAPI) {
  const root = process.env.PI_SPLASH_CORE_DIR ?? join(homedir(), ".pi", "splash-core");
  const settings = await readSettings(root);
  const binary = settings.binary ?? "/opt/homebrew/bin/splash";
  const readyTimeoutMs = settings.readyTimeoutMs ?? 600000;
  const answerReserveTokens = settings.answerReserveTokens ?? 8192;
  const entries = settings.models ?? [];
  const lifecycles = new Map(entries.map(entry => [entry.model, createLifecycle({
    root: serverDir(root, entry.model), binary, readyTimeoutMs,
    args: ["--model", entry.model, ...(entry.args ?? [])],
    watchdog: join(extensionDir, "splash-watchdog.sh"),
  })]));
  let workingStatus: ((message?: string) => void) | undefined;
  let disposed = false;
  let currentRequest: object | undefined;

  function asModel(entry: SplashModel): Model<"openai-completions"> {
    return { id: entry.model, name: `${entry.name ?? entry.model.split("/").at(-1)} (local Splash)`,
      api: "openai-completions", provider: PROVIDER, baseUrl: PLACEHOLDER_URL,
      reasoning: entry.reasoning ?? true, thinkingLevelMap: entry.reasoning === false ? undefined : { off: "none" },
      input: entry.input ?? ["text"], contextWindow: entry.contextWindow,
      maxTokens: entry.maxTokens ?? 32768, cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
      compat: { supportsStore: false, supportsDeveloperRole: false, maxTokensField: "max_tokens",
        supportsStrictMode: false, supportsUsageInStreaming: true, supportsReasoningEffort: true, ...entry.compat },
    };
  }
  const upstream = openAICompletionsApi();
  const prepare = (model: Model<any>, signal: AbortSignal | undefined, run: (model: Model<any>) => ReturnType<ProviderStreams["stream"]>) => {
    const turnStatus = workingStatus;
    const request = {};
    currentRequest = request;
    const status = requestWorkingStatus(message => turnStatus?.(message), signal,
      () => !disposed && workingStatus === turnStatus && currentRequest === request);
    return lazyStream(model, async () => {
      try {
        const lifecycle = lifecycles.get(model.id);
        if (!lifecycle) throw new Error(`${model.id} is not in ${join(root, "settings.json")}`);
        const state = await lifecycle.ensure(signal, status.report);
        signal?.throwIfAborted();
        status.report("Splash ready; waiting for model response");
        return status.follow(run({ ...model, baseUrl: state.apiBaseUrl }));
      } catch (error) { status.finish(); throw error; }
    });
  };
  function budgeted<T extends StreamOptions>(options: T | undefined, model: Model<any>): T & StreamOptions {
    if (!model.reasoning) return options as T & StreamOptions;
    return { ...options, onPayload: async (payload, model) => {
      const replacement = await options?.onPayload?.(payload, model);
      return applyReasoningBudget(replacement ?? payload, answerReserveTokens);
    } } as T & StreamOptions;
  }
  const api: ProviderStreams = {
    stream: (model, context, options) => prepare(model, options?.signal, local => upstream.stream(local, context, budgeted(options, model))),
    streamSimple: (model, context, options) => prepare(model, options?.signal, local => upstream.streamSimple(local, context, budgeted(options, model))),
  };
  const provider = createProvider({ id: PROVIDER, name: "Splash (this Mac)", baseUrl: PLACEHOLDER_URL,
    auth: { apiKey: { name: "Local Splash server", async resolve() { return { auth: { apiKey: "splash-local" }, source: "local splash" }; } } },
    models: entries.map(asModel), api,
  });
  pi.registerProvider({ ...provider, getModels: () => entries.map(asModel) });

  async function pickModel(ctx: any): Promise<string | undefined> {
    if (ctx.model?.provider === PROVIDER && lifecycles.has(ctx.model.id)) return ctx.model.id;
    if (entries.length === 1) return entries[0].model;
    return ctx.hasUI ? ctx.ui.select("Splash model", entries.map(entry => entry.model)) : undefined;
  }
  pi.registerCommand("splash", {
    description: "Local Splash: status, start, stop (release this session), logs, updates",
    handler: async (args, ctx) => {
      let action = args.trim();
      if (!action && ctx.hasUI) action = await ctx.ui.select("Splash (this Mac)", ["status", "start", "stop", "logs", "updates"]) ?? "";
      if (!action) action = "status";
      switch (action) {
        case "start": {
          const model = await pickModel(ctx);
          if (!model) return;
          ctx.ui.setStatus("splash", "Preparing splash");
          try {
            const state = await lifecycles.get(model)!.ensure(undefined, message => ctx.ui.setStatus("splash", message));
            ctx.ui.notify(`Managed splash for ${model}: ${state.apiBaseUrl}`, "info");
          } finally { ctx.ui.setStatus("splash", undefined); }
          break;
        }
        case "stop":
          if (!ctx.isIdle()) throw new Error("Wait for the current turn before releasing Splash");
          for (const lifecycle of lifecycles.values()) await lifecycle.release();
          ctx.ui.notify("Released this session's Splash leases. Each server stops when all its users release it.", "info"); break;
        case "updates":
          ctx.ui.notify(await checkUpdates(binary, { offline: /^(1|true|yes)$/i.test(process.env.PI_OFFLINE ?? "") }), "info"); break;
        case "logs": {
          const model = await pickModel(ctx);
          if (model) await showLogs(ctx, [lifecycles.get(model)!.logFile]);
          break;
        }
        case "status": {
          const lines = await Promise.all(entries.map(async entry => {
            const { state, healthy } = await lifecycles.get(entry.model)!.status();
            return `${entry.model}: ${healthy ? `PID ${state!.pid} at ${state!.apiBaseUrl}` : state ? "stale, stopping or unhealthy" : "not running"}`;
          }));
          ctx.ui.notify(lines.join("\n") || `No models in ${join(root, "settings.json")}`, "info"); break;
        }
        default: throw new Error("Usage: /splash [status|start|stop|logs|updates]");
      }
    },
  });
  pi.on("before_agent_start", (_event, ctx) => {
    currentRequest = undefined;
    workingStatus = ctx.model?.provider === PROVIDER ? message => ctx.ui.setWorkingMessage(message) : undefined;
  });
  pi.on("agent_settled", (_event, ctx) => {
    if (workingStatus) ctx.ui.setWorkingMessage();
    workingStatus = undefined;
    currentRequest = undefined;
  });
  pi.on("session_shutdown", async (event, ctx) => {
    disposed = true;
    if (workingStatus) ctx.ui.setWorkingMessage();
    workingStatus = undefined;
    currentRequest = undefined;
    await Promise.all([...lifecycles.values()].map(lifecycle => lifecycle.dispose(event.reason)));
  });
}
