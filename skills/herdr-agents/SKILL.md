---
name: herdr-agents
description: Launch independent Pi peers in Herdr Core for requested second opinions, reviews or parallel work with normal Pi tools and MCP. Coordinate asynchronously via Intercom.
---

Use only for authorized delegation. Read the herdr-core skill first. Use pi-subagents instead for restricted profiles or scripted workflows.

From the target checkout, run this skill’s `scripts/launch` by absolute path:

```sh
scripts/launch fable r2-migration 'Review the R2 migration at HEAD. Compare both bucket layouts and cite evidence. Read only.'
```

Pick a short task slug so `<profile>-<slug>` is unique among live terminals (max 32 characters, lowercase letters, digits and hyphens). Herdr and Pi use the same name. On `name_taken`, nothing started; retry with a different slug.

The profile selects only model and thinking from `~/.pi/agent/agents/<profile>.md` and global `subagents.agentOverrides` (wins). Give a self-contained brief with scope, constraints and expected result. Start fresh for independent opinions. Use `scripts/launch --fork fable r2-followup '...'` only when the peer needs the conversation and it’s safe to share.

- The task goes in the launch. Keep the returned Herdr `address` and Pi `session`. Don’t resend, poll or wait. Continue working or yield.
- The peer sends results or blockers back. For follow-ups use `intercom({ action: "send", to: "<session>", message: "..." })`, not blocking `ask`.
- On uncertain delivery or a blocker, inspect `hc get <address>` and `hc read <address>` before retrying. Leave permission decisions to the user.
