# SyncPad
SyncPad is a simple web app that lets users create, share, and edit text documents together in real time using password-protected links.

For AI summaries, set `GEMINI_API_KEY` in `server/.env` and optionally set `GEMINI_MODEL` (defaults to `gemini-3.5-flash-lite`). Create an API key in Google AI Studio and restart the server. The summary is generated from the requesting editor's current text and is not saved in the room. Google receives the text; its free-tier terms do not permit submitting sensitive, confidential, or personal information.

## Server configuration

The server validates settings at startup using `server/src/env.ts`. Set a PostgreSQL `DATABASE_URL` and a `BETTER_AUTH_SECRET` of at least 32 characters. Use a separate `COLLABORATION_TOKEN_SECRET` of at least 32 characters for deployments. Omitting it retains the existing fallback to the auth secret. Invalid settings are reported by name only.

## Rate limits

On Render, set `REDIS_URL` on the API service to the internal URL of a dedicated Redis-compatible Key Value instance. All API workers must use the same store. Production and Render require this variable. Local development uses memory when it is unset. If a configured store goes offline, room requests return 503 with a retry delay and sockets retry later.

Check the proxy path for both HTTP and WebSocket upgrades before launch. `TRUST_PROXY_HOPS` counts trusted entries from the right of X-Forwarded-For. It defaults to one on Render and zero for direct connections. Only trust entries set by your own ingress. A different proxy chain requires adjusting this setting.

See `server/.env.example` for quotas. Signed-in users have separate account budgets. Guests share a network budget per route. A broader room API ceiling and socket quotas apply across each public IPv4 address or IPv6 /64, including shared Wi-Fi. Better Auth retains its own defaults. Health checks are exempt.

Unlock and collaboration token requests share a five-minute cooldown after five wrong passwords for the same account and room. REST limits return HTTP 429 with Retry-After in seconds. Socket limits close with code 4429 and a retry delay. Each socket counts messages locally and accepts up to 8 MiB per message by default. Keep the payload limit large enough for a full Yjs resync.

Redis shares quotas and active socket counts. Live Yjs documents and the ten-participant room cap still live in one process. Keep one collaboration instance until rooms have coordinated routing or synchronization.

## Validation

The client and API build independently. Each app owns its Zod schemas under `src/validation/`. When changing a rule, update both apps and compare the first error message for the same input.
