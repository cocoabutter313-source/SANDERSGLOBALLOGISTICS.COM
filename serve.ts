// Production server for the built site. The TanStack Start build emits a portable
// fetch handler (dist/server/server.js) plus static client assets (dist/client);
// this wraps them in a Bun server on port 3000 — static files first, SSR for the
// rest. Run `bun run build` before starting. Restart it with `bun run publish`.
//
// Starting a new instance supersedes the old one: it frees the port no matter
// which user owns the current server (provisioning starts it as `engine`; a team
// member's `bun run publish` runs as their own user), so publish never collides
// with an already-running server. Every sandbox user has passwordless sudo, so
// the takeover works across user boundaries.
import handler from "./dist/server/server.js";
import { handleApiRequest } from "./api-handler.ts";
import { subscribe, unsubscribe, removeAll } from "./src/lib/websocket-pubsub.ts";
import type { ServerWebSocket } from "bun";

type WS = ServerWebSocket<{ dispatchIds: Set<string> }>;

// Pinned, NOT read from the environment. The published preview URL
// (<label>.<PUBLIC_SITE_DOMAIN>) is reverse-proxied to 0.0.0.0:3000 inside the
// sandbox, so the default site MUST bind there. Bun auto-loads .env files, so
// honouring process.env.PORT/HOST would let a stray env var or a .env in the site
// dir silently move the site off :3000 (or onto loopback) and break the public URL.
const PORT = 3000;
const HOST = "0.0.0.0";
const CLIENT_DIR = `${import.meta.dir}/dist/client`;

// Free PORT regardless of which user owns the current listener. lsof runs under
// sudo so it can see (and the kill can signal) a process owned by another user;
// the loop waits for the socket to actually release before we bind.
const freePort =
  `for _ in $(seq 1 25); do ` +
  `pids=$(lsof -t -iTCP:${String(PORT)} -sTCP:LISTEN 2>/dev/null || true); ` +
  `if [ -z "$pids" ]; then exit 0; fi; ` +
  `kill $pids 2>/dev/null || true; sleep 0.2; ` +
  `done`;

// Take over the port, re-freeing and retrying if another publish grabbed it in the
// gap between freeing and binding (last publish wins). Bun.serve throws EADDRINUSE
// synchronously, so without this a raced publish would die while the shell already
// reported success.
for (let attempt = 1; ; attempt++) {
  await Bun.$`sudo sh -c ${freePort}`.quiet().nothrow();
  try {
    Bun.serve({
      port: PORT,
      hostname: HOST,
      async fetch(req, server) {
        const { pathname } = new URL(req.url);

        // WebSocket upgrade for real-time dispatch tracking
        if (pathname === "/ws") {
          const upgraded = (server as { upgrade: (req: Request) => boolean }).upgrade(req);
          if (!upgraded) {
            return new Response("WebSocket upgrade failed", { status: 400 });
          }
          // The response is handled by the websocket handler below
          return undefined;
        }

        // Intercept /api/* requests for our REST API handler
        // (TanStack Start's flat router can't handle nested paths like
        // /api/carriers/available or /api/dispatches/:id/accept)
        if (pathname.startsWith("/api/")) {
          const apiResp = await handleApiRequest(req);
          if (apiResp) return apiResp;
        }

        if (pathname !== "/") {
          const file = Bun.file(CLIENT_DIR + pathname);
          if (await file.exists()) return new Response(file);
        }
        return (
          handler as { fetch: (r: Request) => Response | Promise<Response> }
        ).fetch(req);
      },
      websocket: {
        open(ws: WS) {
          console.log(`WebSocket connected`);
        },
        message(ws: WS, message: string | Buffer) {
          try {
            const msg = JSON.parse(message.toString());
            if (msg.type === "subscribe" && msg.dispatch_id) {
              subscribe(ws, msg.dispatch_id);
              ws.send(JSON.stringify({ type: "subscribed", dispatch_id: msg.dispatch_id }));
            } else if (msg.type === "unsubscribe" && msg.dispatch_id) {
              unsubscribe(ws, msg.dispatch_id);
              ws.send(JSON.stringify({ type: "unsubscribed", dispatch_id: msg.dispatch_id }));
            } else {
              ws.send(JSON.stringify({ type: "error", message: "Unknown message type. Use: {\"type\":\"subscribe\",\"dispatch_id\":\"...\"}" }));
            }
          } catch {
            ws.send(JSON.stringify({ type: "error", message: "Invalid JSON" }));
          }
        },
        close(ws: WS) {
          removeAll(ws);
          console.log(`WebSocket disconnected`);
        },
      },
    });
    break;
  } catch (err) {
    if (attempt >= 10) throw err;
    await Bun.sleep(200);
  }
}

console.log(`team-site serving on http://${HOST}:${String(PORT)}`);
