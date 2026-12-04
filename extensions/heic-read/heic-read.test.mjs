import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import register from "./index.ts";

function handler() {
  let fn;
  register({ on: (name, f) => { assert.equal(name, "tool_call"); fn = f; } });
  return fn;
}

test("converts a rotated HEIC to an upright, stripped JPEG within 2000 px", async () => {
  const dir = mkdtempSync(join(tmpdir(), "heic-read-test-"));
  execFileSync("magick", ["-size", "3000x1000", "gradient:", "-orient", "RightTop", join(dir, "photo.HEIC")]);
  const event = { toolName: "read", input: { path: "photo.HEIC" } };
  await handler()(event, { cwd: dir });
  assert.match(event.input.path, /pi-heic-read\/[0-9a-f]{16}\.jpg$/);
  assert.equal(execFileSync("magick", ["identify", "-format", "%m %wx%h %[orientation]", event.input.path]).toString(), "JPEG 667x2000 Undefined");
  execFileSync("/usr/bin/trash", [dir]);
});

test("leaves other reads untouched", async () => {
  const event = { toolName: "read", input: { path: "notes.md" } };
  await handler()(event, { cwd: "/" });
  assert.equal(event.input.path, "notes.md");
});
