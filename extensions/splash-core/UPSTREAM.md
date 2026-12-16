# Upstream provenance

Lifecycle design and substantial code are adapted from **Armin Ronacher's
[mitsuhiko/pi-ds4](https://github.com/mitsuhiko/pi-ds4)** at:

`db8806cd52757fbaf957fe56b54700a1094a30b8`

The MIT license and Armin's copyright notice are preserved in `LICENSE`.

## Mapping

- `lifecycle.ts`: `index.ts` process identity helpers, mkdir/owner lifecycle
  lock, atomic JSON state, per-PID client leases, 10-second heartbeat,
  45-second stale-lease threshold, random loopback port allocation, detached
  logged server/watchdog spawn, readiness loop, shared startup promise, and
  lease-based shutdown.
- `mlx-watchdog.sh`: adapted directly from `ds4-watchdog.sh`. Retains process
  start-time checks, lease pruning, established-client check, graceful TERM,
  60-second grace, KILL fallback, and shutdown after the last lease.
- `index.ts`: native `createProvider` + `lazyStream`, filesystem model catalog,
  delegated Pi API streaming, `before_agent_start`/`agent_settled` working-message
  restoration (at first content/tool/thinking event, error, abort or shutdown),
  and `session_shutdown` integration. Status callbacks for shared startup are
  per caller; an aborted caller cannot repaint a newer request.
- `log-viewer.ts`: adapted bounded tail (256 KiB/2,000 lines), one-second poll,
  scrolling/following and overlay lifecycle from Armin's `Ds4LogViewer`; two
  local MLX logs are selectable. Non-TUI modes display paths only.

This is an adaptation, not a byte-for-byte vendor copy. Keep future changes
narrow and compare lifecycle fixes against upstream before inventing alternatives.

## Intentional differences

`splash-core` is a fork of this repository's `mlx-core`, which adapted pi-ds4.

1. State lives under `~/.pi/splash-core/servers/<model>`, one lifecycle root
   per model, because `splash serve` serves exactly one model. Each root has
   its own lock, leases, watchdog and server. Arguments are Splash's, with an
   explicit loopback bind and `HF_HUB_OFFLINE=1`. Foreign Splash servers are
   never adopted or stopped; there is no fallback to a process found by port.
2. Liveness uses Splash's `/health`; startup waits for `/ready`, which stays 503
   while the model loads and warms up.
3. The watchdog takes the same lifecycle lock while checking leases and stopping
   the server, preventing a new client acquiring a lease between those steps.
   A live lock owner is not evicted merely because the lock is old.
4. Server identity checks fail closed when process start time is missing.
   The watchdog rechecks identity before KILL. Configuration conflicts fail
   rather than restarting a server another session might be using.
5. `/splash stop` releases only this session's leases; it cannot force-stop others.
   Cancellation of one request does not cancel shared startup.
6. Locks, leases and state files are runtime files this extension creates and
   removes many times a minute. They are deleted directly, never moved to the
   macOS Trash (mlx-core trashed them, which added a Trash entry every few seconds).
7. Models come from `settings.json`, not from scanning a directory.
