import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { promisify } from "node:util";

const exec = promisify(execFile);

export default function (pi: ExtensionAPI) {
  pi.on("tool_call", async (event, ctx) => {
    if (event.toolName !== "read" || !/\.(heic|heif)$/i.test(event.input.path)) return;
    const source = resolve(ctx.cwd, event.input.path.replace(/^~(?=\/)/, homedir()));
    const dir = join(tmpdir(), "pi-heic-read");
    await mkdir(dir, { recursive: true, mode: 0o700 });
    const target = join(dir, `${createHash("sha256").update(source).digest("hex").slice(0, 16)}.jpg`);
    await exec("magick", [source, "-auto-orient", "-resize", "2000x2000>", "-quality", "85", "-strip", target]);
    event.input.path = target;
  });
}
