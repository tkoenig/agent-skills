# Splash provider for Pi

Starts a local [Splash](https://github.com/incoai/splash) server per model on
demand and stops it once no Pi session uses it. Forked from this repository's
`mlx-core`, whose lifecycle is adapted from **Armin Ronacher's
[pi-ds4](https://github.com/mitsuhiko/pi-ds4)**. See [UPSTREAM.md](UPSTREAM.md).

## Requirements

- macOS / Apple Silicon, `/usr/bin/trash`, Node 22.18+ for tests.
- Splash (`brew install incoai/tap/splash`), 1.7.5 tested.
- Every model and its DFlash2 draft already installed. The extension starts
  Splash with `HF_HUB_OFFLINE=1`, so run `splash serve --model …` once by hand
  for a new Hub model. A `--model-dir` model needs its draft in the Hugging Face
  cache (`hf download incoai/<family>-DFlash2`) or `--draft-model`.

## Settings

`~/.pi/splash-core/settings.json`:

```json
{
  "models": [
    {
      "model": "unsloth/Inkling-2-Mini-GGUF:UD-Q4_K_M",
      "input": ["text", "image"],
      "contextWindow": 1010000,
      "compat": { "supportsMidConvoSystemMessages": true },
      "args": ["--max-memory", "40G"]
    },
    {
      "model": "harness-hub/Inkling-2-Mini-pi-adapted",
      "input": ["text", "image"],
      "contextWindow": 1010000,
      "compat": { "supportsMidConvoSystemMessages": true },
      "args": ["--model-dir", "/path/to/Inkling-2-Mini-pi-adapted-Q8_0.gguf",
        "--mmproj", "/path/to/mmproj-BF16.gguf", "--max-memory", "40G"]
    }
  ]
}
```

- `model` is passed as `--model` and is the Pi model ID; with `--model-dir` it
  only names the local model.
- `args` are added to `splash serve`. Each server plans memory as if it ran
  alone, so give each a `--max-memory` that leaves room for the others.
- Optional: `name`, `maxTokens` (32768), `reasoning` (true), `compat`, and at
  the top level `binary` (`/opt/homebrew/bin/splash`), `readyTimeoutMs`
  (600000) and `answerReserveTokens` (8192).

Thinking is capped with Splash's `thinking_token_budget` so that at least
`answerReserveTokens` (at most a quarter of `max_tokens`) stays for the answer.

## Commands

- `/splash status` — every configured model's server state (no startup)
- `/splash start` — start/reuse the current model's server
- `/splash stop` — release **this Pi process's** leases; never force-stop another user
- `/splash logs` — lifecycle/server log viewer for one model
- `/splash updates` — compare the installed version with GitHub's latest release

A server stays up while any Pi process holds a lease on it. Quit Pi or use
`/splash stop` to release it; the watchdog stops the server after the last lease
disappears and its connections close. While it runs, Splash itself frees the
model's memory after 10 minutes idle (`--idle-release`).
