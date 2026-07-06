/**
 * WebSocket pub/sub for real-time dispatch tracking.
 * Store of dispatch_id → Set<WebSocket> subscriptions.
 * Imported by both serve.ts (WebSocket handler) and api-handler.ts (broadcast trigger).
 */
import type { ServerWebSocket } from "bun";

type WS = ServerWebSocket<{ dispatchIds: Set<string> }>;

/** Map of dispatch_id → connected WebSocket clients subscribing to updates */
const subscriptions = new Map<string, Set<WS>>();

/** Map of WebSocket → set of dispatch_ids it's subscribed to (for cleanup) */
const wsSubscriptions = new WeakMap<WS, Set<string>>();

/**
 * Subscribe a WebSocket to updates for a specific dispatch.
 */
export function subscribe(ws: WS, dispatchId: string): void {
  if (!subscriptions.has(dispatchId)) {
    subscriptions.set(dispatchId, new Set());
  }
  subscriptions.get(dispatchId)!.add(ws);

  if (!wsSubscriptions.has(ws)) {
    wsSubscriptions.set(ws, new Set());
  }
  wsSubscriptions.get(ws)!.add(dispatchId);
}

/**
 * Unsubscribe a WebSocket from updates for a specific dispatch.
 */
export function unsubscribe(ws: WS, dispatchId: string): void {
  subscriptions.get(dispatchId)?.delete(ws);
  wsSubscriptions.get(ws)?.delete(dispatchId);
}

/**
 * Remove a WebSocket from all subscriptions (called on close).
 */
export function removeAll(ws: WS): void {
  const subs = wsSubscriptions.get(ws);
  if (subs) {
    for (const dispatchId of subs) {
      subscriptions.get(dispatchId)?.delete(ws);
    }
    subs.clear();
  }
}

/**
 * Broadcast a status update event to all subscribers of a dispatch.
 */
export function broadcastStatusUpdate(dispatchId: string, data: Record<string, unknown>): void {
  const message = JSON.stringify({ type: "status_update", dispatch_id: dispatchId, data });
  const subs = subscriptions.get(dispatchId);
  if (!subs) return;
  for (const ws of subs) {
    try {
      ws.send(message);
    } catch {
      // Connection may have dropped; cleanup is handled in close handler
      subs.delete(ws);
    }
  }
}
