import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { basename, join, resolve } from "node:path";

const idleLimit = 48 * 60 * 60 * 1000;

export default function (pi: ExtensionAPI) {
  let timer: ReturnType<typeof setInterval> | undefined;
  let unsubscribe: (() => void) | undefined;
  let lastActivity: number;
  let timedOut = false;

  function touch() {
    lastActivity = Date.now();
  }

  pi.on("session_start", (_, ctx) => {
    if (ctx.mode !== "tui" || !process.stdin.isTTY) return;
    touch();
    timedOut = false;
    unsubscribe = ctx.ui.onTerminalInput(() => { touch(); });
    timer = setInterval(() => {
      if (Date.now() - lastActivity < idleLimit) return;
      if (!ctx.isIdle() || ctx.hasPendingMessages() || ctx.ui.getEditorText()) return;
      timedOut = true;
      ctx.shutdown();
    }, 60_000);
    timer.unref();
  });

  pi.on("agent_settled", touch);

  pi.on("session_shutdown", (event, ctx) => {
    if (!timer) return;
    clearInterval(timer);
    timer = undefined;
    unsubscribe?.();
    if (event.reason !== "quit") return;

    if (timedOut) process.stdout.write("Pi closed after 48 hours of inactivity.\n");
    const file = ctx.sessionManager.getSessionFile();
    if (!file || !existsSync(file)) return;

    const tty = execFileSync("/usr/bin/tty", { stdio: ["inherit", "pipe", "ignore"], encoding: "utf8" }).trim();
    const dir = join(homedir(), ".pi", "agent", "last-sessions");
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    writeFileSync(join(dir, basename(tty)), `${ctx.cwd}\0${resolve(file)}\0`, { mode: 0o600 });
    process.stdout.write("Type repi to resume this session.\n");
  });
}
