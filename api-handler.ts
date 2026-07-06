/**
 * Catch-all API handler for SGL Dispatch AI.
 * Intercepts /api/* requests before they reach TanStack Start's router.
 * This handles nested paths like /api/carriers/available and
 * /api/dispatches/:id/accept that TanStack Start's flat routing can't handle.
 */
import { execSync } from "child_process";
import { broadcastStatusUpdate } from "./src/lib/websocket-pubsub.ts";

// ── DB helper ────────────────────────────────────────────────────────────
function query<T = Record<string, unknown>>(sql: string): T[] {
  // Strip newlines — team-db CLI doesn't accept multiline SQL strings
  const cleanSql = sql.replace(/\n\s*/g, " ");
  const out = execSync(`team-db ${JSON.stringify(cleanSql)}`, {
    encoding: "utf-8",
    maxBuffer: 10 * 1024 * 1024,
  });
  return JSON.parse(out.trim()) as T[];
}

function sqlValue(v: unknown): string {
  if (v === null || v === undefined) return "NULL";
  if (typeof v === "number") return String(v);
  return JSON.stringify(String(v));
}

// ── Response helpers ─────────────────────────────────────────────────────
function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function error(msg: string, status = 400): Response {
  return json({ error: msg }, status);
}

// ── Route matching ───────────────────────────────────────────────────────
interface RouteMatch {
  handler: (req: Request, params: Record<string, string>) => Promise<Response>;
  params: Record<string, string>;
}

function matchRoute(
  method: string,
  pathname: string
): RouteMatch | null {
  const routes: Array<{
    method: string;
    pattern: RegExp;
    paramNames: string[];
    handler: (req: Request, params: Record<string, string>) => Promise<Response>;
  }> = [
    // GET /api/stats
    {
      method: "GET",
      pattern: /^\/api\/stats\/?$/,
      paramNames: [],
      handler: handleStats,
    },
    // GET /api/loads (with optional ?status= and ?search=)
    {
      method: "GET",
      pattern: /^\/api\/loads\/?$/,
      paramNames: [],
      handler: handleListLoads,
    },
    // GET /api/carriers/available (with ?from=&to=&weight=)
    {
      method: "GET",
      pattern: /^\/api\/carriers\/available\/?$/,
      paramNames: [],
      handler: handleAvailableCarriers,
    },
    // GET /api/dispatches
    {
      method: "GET",
      pattern: /^\/api\/dispatches\/?$/,
      paramNames: [],
      handler: handleListDispatches,
    },
    // POST /api/dispatches
    {
      method: "POST",
      pattern: /^\/api\/dispatches\/?$/,
      paramNames: [],
      handler: handleCreateDispatch,
    },
    // PUT /api/dispatches/:id/accept
    {
      method: "PUT",
      pattern: /^\/api\/dispatches\/([^/]+)\/accept\/?$/,
      paramNames: ["dispatch_id"],
      handler: handleAcceptDispatch,
    },
    // PUT /api/dispatches/:id/reject
    {
      method: "PUT",
      pattern: /^\/api\/dispatches\/([^/]+)\/reject\/?$/,
      paramNames: ["dispatch_id"],
      handler: handleRejectDispatch,
    },
    // GET /api/dispatches/:id/status
    {
      method: "GET",
      pattern: /^\/api\/dispatches\/([^/]+)\/status\/?$/,
      paramNames: ["dispatch_id"],
      handler: handleDispatchStatus,
    },
    // POST /api/orders — create a new load/order with carrier matching
    {
      method: "POST",
      pattern: /^\/api\/orders\/?$/,
      paramNames: [],
      handler: handleCreateOrder,
    },
    // POST /api/status-updates
    {
      method: "POST",
      pattern: /^\/api\/status-updates\/?$/,
      paramNames: [],
      handler: handleCreateStatusUpdate,
    },
  ];

  for (const route of routes) {
    if (route.method !== method) continue;
    const m = pathname.match(route.pattern);
    if (!m) continue;
    const params: Record<string, string> = {};
    for (let i = 0; i < route.paramNames.length; i++) {
      params[route.paramNames[i]] = decodeURIComponent(m[i + 1]);
    }
    return { handler: route.handler, params };
  }
  return null;
}

// ── Handler implementations ──────────────────────────────────────────────

async function handleStats(): Promise<Response> {
  const totalLoads = query<{ cnt: number }>("SELECT COUNT(*) AS cnt FROM loads");
  const dispatched = query<{ cnt: number }>(
    "SELECT COUNT(*) AS cnt FROM loads WHERE status IN ('dispatched','in_transit','delivered')"
  );
  const onTime = query<{ cnt: number }>(
    "SELECT COUNT(*) AS cnt FROM dispatches WHERE status = 'delivered'"
  );
  const accepted = query<{ cnt: number }>(
    "SELECT COUNT(*) AS cnt FROM dispatches WHERE status IN ('accepted','scheduled','in_transit','delivered')"
  );
  const total = query<{ cnt: number }>(
    "SELECT COUNT(*) AS cnt FROM dispatches WHERE status != 'pending'"
  );

  const t = totalLoads[0]?.cnt ?? 0;
  const d = dispatched[0]?.cnt ?? 0;
  return json({
    autonomousRate: t > 0 ? Math.round((d / t) * 1000) / 10 : 0,
    hoursSaved: d * 2,
    onTimeRate: d > 0 ? Math.round(((onTime[0]?.cnt ?? 0) / d) * 1000) / 10 : 0,
    loadAcceptance: (total[0]?.cnt ?? 0) > 0
      ? Math.round(((accepted[0]?.cnt ?? 0) / (total[0]?.cnt ?? 1)) * 1000) / 10
      : 0,
  });
}

async function handleListLoads(req: Request): Promise<Response> {
  const url = new URL(req.url);
  const statusFilter = url.searchParams.get("status");
  const search = url.searchParams.get("search");
  const filters: string[] = [];

  let sql = "SELECT * FROM loads";
  if (statusFilter) filters.push(`status = ${sqlValue(statusFilter)}`);
  if (search) {
    filters.push(
      `(shipper LIKE '%${search}%' OR pickup_location LIKE '%${search}%' OR delivery_location LIKE '%${search}%' OR id LIKE '%${search}%')`
    );
  }
  if (filters.length > 0) sql += " WHERE " + filters.join(" AND ");
  sql += " ORDER BY created_at DESC";

  return json(query(sql));
}

async function handleAvailableCarriers(req: Request): Promise<Response> {
  const url = new URL(req.url);
  const from = url.searchParams.get("from") || "Chicago, IL";
  const to = url.searchParams.get("to") || "Detroit, MI";
  const weight = Number(url.searchParams.get("weight")) || 10000;
  const volume = Number(url.searchParams.get("volume")) || 40;

  const carriers = query(
    "SELECT * FROM carriers WHERE status = 'active' ORDER BY name"
  );

  // Get active dispatch counts
  const counts = query<{ carrier_id: string; cnt: number }>(
    `SELECT carrier_id, COUNT(*) as cnt FROM dispatches
     WHERE status IN ('offered','accepted','scheduled','in_transit')
     GROUP BY carrier_id`
  );
  const loadMap = new Map<string, number>(
    counts.map((r) => [r.carrier_id, r.cnt])
  );

  const scored = carriers.map((c: Record<string, unknown>) => {
    let score = 0;
    const areas: string[] = JSON.parse((c.service_areas as string) || "[]");

    const extractCity = (loc: string) => loc.split(",")[0]?.trim() || loc.trim();

    const pickupCovered = areas.some(
      (a) =>
        from.toLowerCase().includes(a.toLowerCase()) ||
        a.toLowerCase().includes(extractCity(from).toLowerCase())
    );
    const deliveryCovered = areas.some(
      (a) =>
        to.toLowerCase().includes(a.toLowerCase()) ||
        a.toLowerCase().includes(extractCity(to).toLowerCase())
    );

    if (pickupCovered && deliveryCovered) score += 40;
    else if (pickupCovered) score += 20;
    else if (deliveryCovered) score += 15;

    const kgCap = (c.capacity_kg as number) || Infinity;
    const m3Cap = (c.capacity_m3 as number) || Infinity;

    if (weight <= kgCap && volume <= m3Cap) {
      score += weight / kgCap <= 0.8 && volume / m3Cap <= 0.8 ? 30 : 25;
    } else {
      score += 5;
    }

    const active = loadMap.get(c.id as string) || 0;
    if (active === 0) score += 20;
    else if (active <= 2) score += 15;
    else if (active <= 5) score += 10;
    else score += 5;

    if (areas.length >= 5) score += 10;
    else if (areas.length >= 3) score += 5;

    return {
      id: c.id,
      name: c.name,
      contact: c.contact,
      capacity_kg: kgCap,
      capacity_m3: m3Cap,
      service_areas: areas,
      status: c.status,
      rating: Math.round((score / 20) * 10) / 10,
    };
  });

  scored.sort((a, b) => b.rating - a.rating);
  return json(scored.slice(0, 10));
}

async function handleListDispatches(): Promise<Response> {
  return json(
    query(
      `SELECT d.id, d.status, d.offered_at, d.accepted_at, d.pickup_at, d.delivered_at,
              l.id AS load_id, l.shipper, l.pickup_location, l.delivery_location,
              c.id AS carrier_id, c.name AS carrier_name
       FROM dispatches d
       LEFT JOIN loads l ON d.load_id = l.id
       LEFT JOIN carriers c ON d.carrier_id = c.id
       ORDER BY d.offered_at DESC`
    )
  );
}

async function handleCreateDispatch(req: Request): Promise<Response> {
  const body: Record<string, unknown> = await req.json();
  const loadId = body.load_id as string;
  const carrierId = body.carrier_id as string;

  if (!loadId || !carrierId) {
    return error("load_id and carrier_id are required");
  }

  const loads = query(`SELECT id, status FROM loads WHERE id = ${sqlValue(loadId)}`);
  if (loads.length === 0) return error("Load not found", 404);

  const carriers = query(`SELECT id FROM carriers WHERE id = ${sqlValue(carrierId)}`);
  if (carriers.length === 0) return error("Carrier not found", 404);

  const id = `disp-${String((query("SELECT COUNT(*) AS cnt FROM dispatches")[0]?.cnt ?? 0) + 1).padStart(3, "0")}`;
  const now = new Date().toISOString();

  query(
    `INSERT INTO dispatches (id, load_id, carrier_id, status, offered_at) VALUES (${sqlValue(id)}, ${sqlValue(loadId)}, ${sqlValue(carrierId)}, 'offered', ${sqlValue(now)})`
  );
  query(`UPDATE loads SET status = 'dispatched' WHERE id = ${sqlValue(loadId)}`);

  return json({ id, load_id: loadId, carrier_id: carrierId, status: "offered", offered_at: now }, 201);
}

async function handleAcceptDispatch(
  req: Request,
  params: Record<string, string>
): Promise<Response> {
  const dispatchId = params.dispatch_id;
  const body: Record<string, unknown> = await req.json().catch(() => ({}));
  const pickupAt = body.pickup_at as string | undefined;

  const dispatches = query(
    `SELECT id, status FROM dispatches WHERE id = ${sqlValue(dispatchId)}`
  );
  if (dispatches.length === 0) return error("Dispatch not found", 404);

  const now = new Date().toISOString();
  const pickup = pickupAt || now;

  query(
    `UPDATE dispatches SET status = 'accepted', accepted_at = ${sqlValue(now)}, pickup_at = ${sqlValue(pickup)} WHERE id = ${sqlValue(dispatchId)}`
  );

  return json({ id: dispatchId, status: "accepted", accepted_at: now, pickup_at: pickup });
}

async function handleRejectDispatch(
  req: Request,
  params: Record<string, string>
): Promise<Response> {
  const dispatchId = params.dispatch_id;

  const dispatches = query(
    `SELECT id, load_id, status FROM dispatches WHERE id = ${sqlValue(dispatchId)}`
  );
  if (dispatches.length === 0) return error("Dispatch not found", 404);

  const loadId = (dispatches[0] as Record<string, unknown>).load_id as string;

  query(
    `UPDATE dispatches SET status = 'cancelled' WHERE id = ${sqlValue(dispatchId)}`
  );
  query(`UPDATE loads SET status = 'pending' WHERE id = ${sqlValue(loadId)}`);

  return json({ id: dispatchId, status: "cancelled" });
}

async function handleDispatchStatus(
  req: Request,
  params: Record<string, string>
): Promise<Response> {
  const dispatchId = params.dispatch_id;

  const dispatches = query(
    `SELECT d.*, l.shipper, l.pickup_location, l.delivery_location, l.weight, l.volume,
            c.name AS carrier_name, c.contact AS carrier_contact
     FROM dispatches d
     LEFT JOIN loads l ON d.load_id = l.id
     LEFT JOIN carriers c ON d.carrier_id = c.id
     WHERE d.id = ${sqlValue(dispatchId)}`
  );

  if (dispatches.length === 0) return error("Dispatch not found", 404);

  const updates = query(
    `SELECT * FROM status_updates WHERE dispatch_id = ${sqlValue(dispatchId)} ORDER BY timestamp DESC`
  );

  return json({ dispatch: dispatches[0], status_updates: updates });
}

async function handleCreateStatusUpdate(req: Request): Promise<Response> {
  const body: Record<string, unknown> = await req.json();
  const dispatchId = body.dispatch_id as string;
  const eventType = body.event_type as string;
  const location = body.location as string | undefined;
  const notes = body.notes as string | undefined;

  if (!dispatchId || !eventType) {
    return error("dispatch_id and event_type are required");
  }

  const validEvents = ["picked_up", "en_route", "delivered", "delayed", "exception"];
  if (!validEvents.includes(eventType)) {
    return error(`event_type must be one of: ${validEvents.join(", ")}`);
  }

  // Verify dispatch exists
  const dispatches = query(
    `SELECT id, status FROM dispatches WHERE id = ${sqlValue(dispatchId)}`
  );
  if (dispatches.length === 0) return error("Dispatch not found", 404);

  const id = `st-${String((query("SELECT COUNT(*) AS cnt FROM status_updates")[0]?.cnt ?? 0) + 1).padStart(3, "0")}`;
  const now = new Date().toISOString();

  query(
    `INSERT INTO status_updates (id, dispatch_id, event_type, location, notes, timestamp) VALUES (${sqlValue(id)}, ${sqlValue(dispatchId)}, ${sqlValue(eventType)}, ${sqlValue(location)}, ${sqlValue(notes)}, ${sqlValue(now)})`
  );

  // Auto-advance dispatch status based on event type
  if (eventType === "picked_up") {
    query(`UPDATE dispatches SET status = 'in_transit' WHERE id = ${sqlValue(dispatchId)}`);
  } else if (eventType === "delivered") {
    query(`UPDATE dispatches SET status = 'delivered', delivered_at = ${sqlValue(now)} WHERE id = ${sqlValue(dispatchId)}`);
  }

  // Broadcast to WebSocket subscribers
  broadcastStatusUpdate(dispatchId, { id, event_type: eventType, location, notes, timestamp: now });

  return json({ id, dispatch_id: dispatchId, event_type: eventType, location, notes, timestamp: now }, 201);
}

// ── Order Intake ───────────────────────────────────────────────────────────

/** Extract city from "City, State" format */
function extractCity(location: string): string {
  const parts = location.split(",");
  return parts[0]?.trim() || location.trim();
}

/** Score carriers for matching (inline version of matching.ts for catch-all handler) */
function scoreCarriers(
  carriers: Record<string, unknown>[],
  pickupLocation: string,
  deliveryLocation: string,
  weightKg: number,
  volumeM3: number
) {
  // Get active dispatch counts
  const dispatchCounts = query<{ carrier_id: string; cnt: number }>(
    `SELECT carrier_id, COUNT(*) as cnt FROM dispatches WHERE status IN ('offered','accepted','scheduled','in_transit') GROUP BY carrier_id`
  );
  const loadMap = new Map<string, number>();
  for (const row of dispatchCounts) {
    loadMap.set(row.carrier_id, row.cnt);
  }

  const scored = carriers.map((c) => {
    let score = 0;
    const reasons: string[] = [];
    const areas: string[] = JSON.parse((c.service_areas as string) || "[]");

    // 1. Service area (40 pts)
    const pickupCov = areas.some(
      (a) => pickupLocation.toLowerCase().includes(a.toLowerCase()) || a.toLowerCase().includes(extractCity(pickupLocation).toLowerCase())
    );
    const deliveryCov = areas.some(
      (a) => deliveryLocation.toLowerCase().includes(a.toLowerCase()) || a.toLowerCase().includes(extractCity(deliveryLocation).toLowerCase())
    );

    if (pickupCov && deliveryCov) { score += 40; reasons.push("Covers both pickup and delivery areas"); }
    else if (pickupCov) { score += 20; reasons.push("Covers pickup area"); }
    else if (deliveryCov) { score += 15; reasons.push("Covers delivery area"); }
    else { reasons.push("Service area does not match"); }

    // 2. Capacity (30 pts)
    const kgCap = (c.capacity_kg as number) || Infinity;
    const m3Cap = (c.capacity_m3 as number) || Infinity;
    if (weightKg <= kgCap && volumeM3 <= m3Cap) {
      const kgR = weightKg / kgCap;
      const m3R = volumeM3 / m3Cap;
      if (kgR <= 0.2 && m3R <= 0.2) { score += 20; reasons.push("Load well within capacity"); }
      else if (kgR <= 0.8 && m3R <= 0.8) { score += 30; reasons.push("Good capacity fit"); }
      else { score += 25; reasons.push("Adequate capacity"); }
    } else {
      score += 5;
      reasons.push(`Limited capacity${weightKg > kgCap ? " (over weight)" : ""}${volumeM3 > m3Cap ? " (over volume)" : ""}`);
    }

    // 3. Availability (20 pts)
    const activeLoads = loadMap.get(c.id as string) || 0;
    if (activeLoads === 0) { score += 20; reasons.push("No active dispatches — immediately available"); }
    else if (activeLoads <= 2) { score += 15; reasons.push(`Lightly loaded (${activeLoads} active)`); }
    else if (activeLoads <= 5) { score += 10; reasons.push(`Moderately loaded (${activeLoads} active)`); }
    else { score += 5; reasons.push(`Heavily loaded (${activeLoads} active)`); }

    // 4. Breadth (10 pts)
    if (areas.length >= 5) { score += 10; reasons.push("Broad service area coverage"); }
    else if (areas.length >= 3) { score += 5; reasons.push("Regional coverage"); }

    return {
      id: c.id,
      name: c.name,
      contact: c.contact,
      capacity_kg: kgCap,
      capacity_m3: m3Cap,
      service_areas: areas,
      rating: Math.round((score / 20) * 10) / 10,
      score,
      reasons,
    };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, 10);
}

async function handleCreateOrder(req: Request): Promise<Response> {
  const body: Record<string, unknown> = await req.json();
  const shipper = body.shipper as string;
  const pickupLocation = body.pickup_location as string;
  const deliveryLocation = body.delivery_location as string;
  const weight = Number(body.weight) || 0;
  const volume = Number(body.volume) || 0;
  const requiredBy = body.required_by as string | undefined;

  if (!shipper || !pickupLocation || !deliveryLocation) {
    return error("shipper, pickup_location, and delivery_location are required");
  }

  const total = (query("SELECT COUNT(*) AS cnt FROM loads")[0]?.cnt ?? 0) + 1;
  const id = `load-${String(total).padStart(3, "0")}`;
  const now = new Date().toISOString();

  query(
    `INSERT INTO loads (id, shipper, pickup_location, delivery_location, weight, volume, required_by, status, created_at) VALUES (${sqlValue(id)}, ${sqlValue(shipper)}, ${sqlValue(pickupLocation)}, ${sqlValue(deliveryLocation)}, ${sqlValue(weight)}, ${sqlValue(volume)}, ${sqlValue(requiredBy)}, 'pending', ${sqlValue(now)})`
  );

  const carriers = query("SELECT * FROM carriers WHERE status = 'active'");
  const matches = scoreCarriers(carriers, pickupLocation, deliveryLocation, weight, volume);

  return json({
    id,
    shipper,
    pickup_location: pickupLocation,
    delivery_location: deliveryLocation,
    weight,
    volume,
    required_by: requiredBy || null,
    status: "pending",
    created_at: now,
    matches,
  }, 201);
}

// ── Main entry point ─────────────────────────────────────────────────────
export async function handleApiRequest(req: Request): Promise<Response | null> {
  const { pathname } = new URL(req.url);

  if (!pathname.startsWith("/api/")) return null;

  const match = matchRoute(req.method, pathname);
  if (!match) {
    return error(`No route found: ${req.method} ${pathname}`, 404);
  }

  try {
    return await match.handler(req, match.params);
  } catch (err) {
    console.error("API error:", err);
    return error("Internal server error", 500);
  }
}