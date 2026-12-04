# Agent Skills

Custom skills, prompts, subagents, and extensions for [pi-coding-agent](https://github.com/mariozechner/pi-coding-agent).

## Installation

```bash
./bin/sync
```

This syncs skills, prompts, and extensions based on `config.yml` - adds new ones, removes old ones.

## Configuration

Edit `config.yml` to control what's installed globally:

```yaml
# Skills to install globally (~/.pi/agent/skills/)
global_skills:
  - github
  - safari-cli

# Prompts to install globally (~/.pi/agent/prompts/)
global_prompts:
  - commit
  - pr-review

# Extensions to install globally (~/.pi/agent/extensions/)
global_extensions:
  - infra-guard
```

Run `./bin/sync` after changes.

## Per-Project Setup

Symlink skills, prompts, or extensions to any project:

```bash
# Skills
ln -s ~/Development/tkoenig/agent-skills/skills/daisyui .pi/skills/daisyui

# Prompts
ln -s ~/Development/tkoenig/agent-skills/prompts/commit.md .pi/prompts/commit.md

# Extensions
ln -s ~/Development/tkoenig/agent-skills/extensions/infra-guard .pi/extensions/infra-guard
```

## Subagents

### privacy-auditor
Local-only credential and privacy review with `splash/harness-hub/Inkling-2-Mini-pi-adapted`.
Uses fresh context, only `read`, `grep`, `find`, and `ls`, and explicitly loads the
Splash extension rather than ambient extensions. Returns redacted findings, not values.
Requires `splash-core` and its downloaded Inkling model. As with `historian`, agents are
linked separately from `bin/sync` (destination must not already exist):

```sh
mkdir -p ~/.pi/agent/agents
ln -s "$PWD/agents/privacy-auditor.md" ~/.pi/agent/agents/privacy-auditor.md
```

```text
/run privacy-auditor "Review only /absolute/path/to/config.json for values that should not be committed. Report locations and categories, never values."
```

Keep launches on the configured local model with fresh context; do not override
the model to a cloud provider or fork a sensitive session. These defaults are not
a security sandbox: runtime/settings overrides can change them, local transcripts
retain tool results, and the parent receives the child's answer. Do not inspect
raw child transcripts with a cloud model. Redaction instructions are not a hard
output filter; use human review or a deterministic redaction step for strict
confidentiality. No sensitive-file audit is run during installation.

### historian
Searches previous Pi sessions to recover decisions, rationale, changes, and unresolved work with source citations. Uses GPT-6.1 Sol with low thinking and fresh context. It searches with the `pi-session-query` helper, then inspects session records directly rather than launching a nested Pi process.

Requires the `pi-subagents` package and access to `openai-codex/gpt-6.1-sol`. The agent is read-only by instruction, not a filesystem sandbox.

Subagents are installed separately from `./bin/sync`. From this repository, link the agent globally (the destination must not already exist):

```bash
mkdir -p ~/.pi/agent/agents
ln -s "$PWD/agents/historian.md" ~/.pi/agent/agents/historian.md
```

The search helper is available at `skills/pi-session-query/tools/session-search`; the agent expects that skill at `~/.pi/agent/skills/pi-session-query`. If it is not linked already, link it with:

```bash
ln -s "$PWD/skills/pi-session-query" ~/.pi/agent/skills/pi-session-query
```

If the helper is unavailable, the agent can fall back to read-only session discovery with `rg` and `find`.

```text
/run historian "Why did we choose fnox in the dotfiles setup?"
```

## Skills

### anachb
Build AnachB map links and query current Austrian cycling, driving, public transport and walking estimates with the bundled Python CLI. No personal login or persistent credentials. Activated per project by symlink.

### css-cascade-debugging
Debug CSS override issues involving Tailwind/DaisyUI cascade layers, specificity, `:where()`, generated CSS order, and computed browser styles.

### daisyui
DaisyUI 5 components and Tailwind CSS 4 templates.  
**Requires:** daisyUI Blueprint MCP (server name `daisyui`)

### explainer-video
Short narrated explainer videos from an issue, PR, document or notes: local Qwen3-TTS narration (preset or cloned voice, English or German), HTML scenes rendered with headless Chrome and ffmpeg. Used by the `/explainer` prompt.

### github
GitHub CLI integration (`gh` for issues, PRs, CI).  
**Install:** `brew install gh`

### grafana-k6-load-testing
Run and analyze Grafana Cloud k6 tests through the CLI and a token-safe, read-only REST API.

### hcloud
Hetzner Cloud management via `hcloud` CLI.  
**Install:** `brew install hcloud`

### hunk-review
Review live Hunk sessions using the skill bundled with the installed CLI. `skills/hunk-review` follows Homebrew's stable Hunk path so skill instructions update with Hunk.

**Install:** `brew install hunk`

### heroku
Manage Heroku apps, dynos, add-ons, config, and restarts via Heroku CLI/API.

### icloud
Safely work with iCloud Drive documents using a read-only, fail-closed local metadata checker. Project instructions own archive paths; explicit paths and optional `--root` keep checks scoped. Requires macOS `fileproviderctl` and Python 3.10+.

```sh
python3 skills/icloud/scripts/check-sync.py --root "/path/to/iCloud/archive" "/path/to/document"
python3 -B -m unittest discover -s skills/icloud/tests -v
```

Exit codes: `0` expected local flags, `1` differing sync status, `2` unknown/incomplete. Does not read document contents, download files, or prove receipt on another device or Calendar/EventKit sync. See [`skills/icloud/SKILL.md`](skills/icloud/SKILL.md). Not globally activated; linking/installing remains a separate choice.

### omniwm-computer-use
Local Pi adaptation inspired by the community OmniWM Computer Use skill.
Provides exact-window CLI targeting, Dwindle configuration guidance, and a
synchronous command wrapper that restores focus without a background daemon.
Requires OmniWM with IPC enabled; the optional wrapper uses Python 3.

### openscad
Create, validate, preview, and export OpenSCAD 3D models for 3D printing.

### safari-cli
Safari browser automation via AppleScript.  
**Setup:** Safari > Develop > Allow JavaScript from Apple Events

### sentry
Sentry error tracking and issue management.

### skill-manager
Manage project-level skills (local only by default).

### slack-assistant
Directory-scoped Slack search, reading, and native unsent drafts via SlackCLI. Routes `~/Development/wearedevs/` and `~/Development/wollzelle/` to explicitly bound workspace profiles. Draft-first; send in Slack or explicitly approve an agent send, including attachments or Block Kit layouts.

**Install:** `brew install shaharia-lab/tap/slackcli` (tracked in dotfiles). See the skill for interactive browser login and workspace binding. Credentials use SlackCLI's private native storage, not fnox.

### unifi
Manage and inspect UniFi Network controllers via `uvx unifi-cli`.

### vscode
VS Code integration for viewing diffs.

## Prompts

### commit
Review and commit staged changes with verification, conventional commits, and optional PR creation.

### dependabot
Review all open Dependabot PRs, research upstream dependency changes, and recommend merge safety.

### explainer
Make a short narrated explainer video for an issue, PR, document or topic, using the `explainer-video` skill.

### is
Verify a GitHub issue against the code and propose the smallest useful change. Analysis only.

### pr-review
Structured PR review with issue analysis and code quality checks.

### pr-review-parallel
PR investigation followed by three independent parallel reviews: correctness, tests, and maintainability. Evidence-backed synthesis; review-only.

### recent-changes
Show recent git commits by other team members since your last work session.

### simplify
Simplify the current implementation while preserving behavior.

### wait-what
Re-pitch the previous response with brief context and concise Simplified Technical English.

## Extensions

### private
Adds `/private`: starts a fresh session in the current Pi window, selects local
Inkling, and names it `Private`. Tools, configuration, and session saving stay normal.
No launcher, extra prompt, status label, or model lock. Requires `splash-core` and
its installed Inkling model.
Enabled through `global_extensions`; see
[`extensions/private/README.md`](extensions/private/README.md) for boundaries and tests.

### heic-read
Pi's `read` shows only PNG, JPEG, GIF, WebP and BMP as images and returns a HEIC
photo as binary text (about 25K tokens). This converts `.heic`/`.heif` reads to an
upright JPEG of at most 2000 px with ImageMagick (`-auto-orient`, `-strip` removes
EXIF/GPS) in `$TMPDIR/pi-heic-read`, so every model gets a small, correctly rotated
image. Enabled through `global_extensions`. Test: `node --test extensions/heic-read/heic-read.test.mjs`.

### splash-core
Local [Splash](https://github.com/incoai/splash) provider: starts one loopback
`splash serve` per configured model on demand and stops it after the last Pi
session releases it, using Armin Ronacher's `pi-ds4` lease and watchdog approach.
Enabled through `global_extensions`. See
[`extensions/splash-core/README.md`](extensions/splash-core/README.md) for settings,
provenance and tests.

### infra-guard
Blocks SSH, Ansible, Terraform, rsync, and scp commands to prevent accidental remote server access. These commands should be executed by the user, not the AI agent.

### openai-image-gen
Adds `openai_generate_image` for OpenAI GPT Image generation via OpenCode, ChatGPT subscription login, or OpenAI API credentials.

### current-pr
Non-blocking GitHub PR status footer for pi. Async replacement for `npm:pi-pr-status`; shows PR checks/review threads top-right in the footer.

### rubydex
Adds Rubydex MCP tools via MCPorter for semantic Ruby declaration search, declaration details, descendants, constant references, and per-file declarations.
