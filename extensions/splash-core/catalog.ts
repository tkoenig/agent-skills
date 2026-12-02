import type { Model } from "@earendil-works/pi-ai";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

export interface SplashModel {
  model: string;
  args?: string[];
  name?: string;
  input?: ("text" | "image")[];
  contextWindow: number;
  maxTokens?: number;
  reasoning?: boolean;
  compat?: Model<"openai-completions">["compat"];
}
export interface SplashSettings {
  binary?: string;
  readyTimeoutMs?: number;
  answerReserveTokens?: number;
  models?: SplashModel[];
}

export async function readSettings(root: string): Promise<SplashSettings> {
  try { return JSON.parse(await readFile(join(root, "settings.json"), "utf8")); }
  catch (e: any) { if (e.code === "ENOENT") return {}; throw e; }
}

export const serverDir = (root: string, model: string) => join(root, "servers", model.replace(/[^A-Za-z0-9._-]/g, "_"));
