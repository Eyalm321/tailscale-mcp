# Changelog

All notable changes to this project are documented in this file.

## [1.3.5] - 2026-12-18

No tool or API changes. Same runtime support. The version skips 1.3.1 to 1.3.4, which the upstream project this fork comes from already released.

### Fixed

- HTTP mode (`MCP_TRANSPORT=http`): the server now shuts down cleanly on SIGTERM and SIGINT. It stops accepting connections, closes idle keep-alive connections, lets in-flight requests finish, flushes the logger and exits 0. If that takes more than 5 s (the logger flush included), or a second signal arrives, it logs and exits 1. In the Docker image the server runs as PID 1, so `docker stop` used to wait out its timeout and then kill it (#16, #19).

### Security

- Docker image: the production stage runs `apk upgrade`, so each build takes the current Alpine security fixes (#13), and the image ships only production dependencies, no dev tooling (#15).
- Docker image: `main` is rebuilt weekly without the layer cache, so OS fixes reach it between pushes. Rebuilds push `:main` and a dated `:main-YYYYMMDD` and leave `sha-` tags unchanged; the Trivy scan runs on the pushed digest (#14, #17).
- Dev dependencies: `esbuild` 0.28.2 and `tsx` 4.23.15 (GHSA-g7r4-m6w7-qqqr, a dev-server issue; not in the published package) (#12).

## [1.3.0] - 2026-11-22

No tool or API changes. Drops Node 20.

### Changed

- Requires Node 22 or later (`engines.node >=22`); Node 20 reached end of life in April 2026. CI and the publish build run on Node 22 (the npm job stays on Node 24 for trusted publishing). `@types/node` follows the lowest supported major (22).
- CI: every `actions/checkout` sets `persist-credentials: false`, so later steps get no git token (#9).

## [1.2.5] - 2026-11-18

No tool or API changes. Same runtime support.

### Fixed

- MCP `serverInfo.version` reported a hard-coded `1.0.0` for every release. It now reports the package version, and a test fails if `src/version.ts` and `package.json` disagree.

## [1.2.4] - 2026-11-16

No tool or API changes. Same runtime support.

### Security

- `hono` 4.13.14 → 4.13.16 and `@hono/node-server` 1.19.17 → 2.1.6 (overrides; both come in through `@modelcontextprotocol/sdk`, whose range `^1.19.9 || ^2.0.5` includes 2.x). `bun audit` is clean at moderate and above, so the CI audit step no longer ignores the 7 hono / @hono/node-server advisories (T581).

### Fixed

- HTTP mode (`MCP_TRANSPORT=http`): an error that reached express (a body that is not valid JSON, a body over the size limit, ...) got express's default HTML error page, which includes a stack trace unless `NODE_ENV=production`. It now gets a JSON-RPC error with `id: null` and no error detail: 400 / -32700 "Parse error" for invalid JSON, the same 4xx status / -32600 "Invalid Request" for other client errors, and 500 / -32603 "Internal error" otherwise.

## [1.2.3] - 2026-11-15

No tool or API changes. Same runtime support.

### Security

- `@modelcontextprotocol/sdk` 1.29.0 → 1.32.2, `zod` 4.3.6 → 4.6.7, `axios` 1.16.0 → 1.21.0. All high and critical findings in the express-side dependencies are fixed (proxy-addr, body-parser, qs, ip-address).
- Remaining moderates (`hono`, `@hono/node-server`) are not reachable: hono is unused, and the opt-in HTTP mode uses only `@hono/node-server`'s getRequestListener (T581). The CI audit gate ignores exactly those advisory ids until the follow-up bump.
- Every dependency version is at least 14 days old.

### Maintenance

- Dependabot (bun, GitHub Actions, Docker) with a 14-day cooldown.
- Workflow actions and Docker base images are pinned to commit SHAs or digests.
- Logger tests fixed for current bun.
- npm publishing uses trusted publishing (OIDC).

## [1.0.0] - 2026-04-25

### Added

- Rebuilt the server as a Bun-first TypeScript MCP server using the high-level MCP SDK server API.
- Added a single MCP server factory with modular capability registration for tools, resources, prompts, and transports.
- Added stdio-first startup for local MCP clients, with logs kept off stdout.
- Added optional Streamable HTTP transport with localhost binding by default.
- Added HTTP bearer token enforcement, Host header validation, request size limits, and in-memory rate limiting.
- Added centralized Zod environment validation for transport, HTTP auth, Tailscale credentials, tailnet selection, logging, and allowed tool risk.
- Added OAuth client credentials support with token caching and API key compatibility fallback.
- Added a Tailscale service layer over API and CLI clients.
- Added structured MCP tool responses and output schemas for device, network, ACL, and admin tools.
- Added read-only resources:
  - `tailscale://tailnet/summary`
  - `tailscale://devices`
  - `tailscale://devices/{deviceId}`
  - `tailscale://acl/current`
- Added prompts:
  - `diagnose_tailnet_connectivity`
  - `review_acl_change`
- Added risk-gated tool execution with `read`, `write`, and `admin` levels.
- Added tests for config validation, redaction, HTTP auth helpers, risk gates, and logger behavior.
- Added TypeScript declaration build support through `tsconfig.build.json`.

### Changed

- Updated the runtime and deployment posture around Bun for development, builds, and production containers.
- Updated Docker production image to use the Bun runtime.
- Reworked README guidance around local stdio usage, private HTTP deployment, OAuth credentials, risk levels, and Tailscale Serve.
- Updated `.env.example` to document the new transport, auth, logging, and risk configuration.
- Updated CI to include audit and build checks alongside typecheck, lint, and tests.
- Updated the build pipeline to emit executable Bun-compatible output plus declarations.
- Upgraded TypeScript to `6.0.3`.

### Security

- Added structured secret redaction for Tailscale auth keys, bearer tokens, API keys, OAuth secrets, and auth-related command arguments.
- Changed stdio logging behavior so operational logs go to stderr or file destinations, preserving stdout for JSON-RPC messages.
- Defaulted HTTP mode to `127.0.0.1` and required explicit bearer authentication.
- Added private-host validation for HTTP requests to reduce DNS rebinding exposure.
- Added fail-closed risk checks so write and admin operations require explicit `TAILSCALE_ALLOWED_TOOL_RISK` elevation.
- Reduced brittle external API parsing by accepting unknown Tailscale API response fields.

### Fixed

- Fixed the previous Docker mismatch where the production image used Node while the command expected Bun.
- Fixed Tailscale CLI command logging so sensitive command arguments are redacted.
- Fixed `ipaddr.js` ESM interop for IP and CIDR validation.
- Fixed Tailscale ping argument ordering for current CLI syntax.
- Added a ping timeout in CLI paths to avoid slow or hanging validation scenarios.

### Compatibility Notes

- The package name remains `@hexsleeves/tailscale-mcp-server`.
- Existing stable tool names are preserved where practical.
- HTTP mode is now private and authenticated by default. Set `MCP_HTTP_BEARER_TOKEN` when enabling HTTP transport.
- Mutating and destructive tools now require explicit `TAILSCALE_ALLOWED_TOOL_RISK` configuration.

[1.0.0]: https://github.com/HexSleeves/tailscale-mcp/compare/v0.3.2...v1.0.0
