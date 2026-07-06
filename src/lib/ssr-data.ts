/**
 * Server-side data functions for SSR route loaders.
 * Uses query() directly from db.ts (not fetch /api/*) so it works
 * during server-side rendering without going through the Bun API interceptor.
 */
import { query, sqlValue } from "~/lib/db";
import { findBestMatches } from "~/lib/matching";
import type {
  DashboardStats,
  Load,
  Dispatch,
  Carrier,
  StatusUpdate,
  LoadsFilter,
  CarriersParams,
} from "./types";

// ── Dashboard Stats ────────────────────────────────────────────────────────

export function getDashboardStats(): DashboardStats {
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
  const totalDispatched = query<{ cnt: number }>(
    "SELECT COUNT(*) AS cnt FROM dispatches WHERE status != 'pending'"
  );

  const t = totalLoads[0]?.cnt ?? 0;
  const d = dispatched[0]?.cnt ?? 0;
  const a = accepted[0]?.cnt ?? 0;
  const tot = totalDispatched[0]?.cnt ?? 1;

  return {
    autonomousRate: t > 0 ? Math.round((d / t) * 1000) / 10 : 0,
    hoursSaved: d * 2,
    onTimeRate: d > 0
      ? Math.round(((onTime[0]?.cnt ?? 0) / d) * 1000) / 10
      : 0,
    loadAcceptance: tot > 0 ? Math.round((a / tot) * 1000) / 10 : 0,
  };
}

// ── Loads ──────────────────────────────────────────────────────────────────

export function getLoads(filters?: LoadsFilter): Load[] {
  const where: string[] = [];
  if (filters?.status) where.push(`status = ${sqlValue(filters.status)}`);
  if (filters?.search) {
    const q = filters.search;
    where.push(
      `(shipper LIKE '%${q}%' OR pickup_location LIKE '%${q}%' OR delivery_location LIKE '%${q}%' OR id LIKE '%${q}%')`
    );
  }
  let sql = "SELECT * FROM loads";
  if (where.length > 0) sql += " WHERE " + where.join(" AND ");
  sql += " ORDER BY created_at DESC";
  return query<Load>(sql);
}

// ── Carriers ───────────────────────────────────────────────────────────────

export function getCarriers(params?: CarriersParams): Carrier[] {
  if (params?.from || params?.to || params?.weight) {
    const matches = findBestMatches({
      pickupLocation: params.from || "Chicago, IL",
      deliveryLocation: params.to || "Detroit, MI",
      weightKg: params.weight || 10000,
      volumeM3: 40,
    });
    return matches.map((m) => ({
      id: m.carrierId,
      name: m.name,
      contact: m.contact,
      capacity_kg: m.capacityKg,
      capacity_m3: m.capacityM3,
      service_areas: [],
      status: "active" as const,
      rating: Math.round((m.score / 20) * 10) / 10,
    }));
  }

  const rows = query<Record<string, unknown>>(
    "SELECT * FROM carriers ORDER BY name"
  );
  return rows.map((r) => ({
    id: r.id as string,
    name: r.name as string,
    contact: (r.contact as string) || undefined,
    capacity_kg: (r.capacity_kg as number) || 0,
    capacity_m3: (r.capacity_m3 as number) || 0,
    service_areas: JSON.parse((r.service_areas as string) || "[]"),
    status: (r.status as "active") || "active",
    rating: 0,
  }));
}

// ── Dispatches ─────────────────────────────────────────────────────────────

export function getDispatches(): Dispatch[] {
  return query<Dispatch>(
    `SELECT d.id, d.status, d.offered_at, d.accepted_at, d.pickup_at, d.delivered_at,
            l.id AS load_id, l.shipper, l.pickup_location, l.delivery_location,
            c.name AS carrier_name, c.contact AS carrier_contact
     FROM dispatches d
     LEFT JOIN loads l ON d.load_id = l.id
     LEFT JOIN carriers c ON d.carrier_id = c.id
     ORDER BY d.offered_at DESC`
  );
}

// ── Dispatch Status ────────────────────────────────────────────────────────

export function getDispatchStatus(
  dispatchId: string
): { dispatch: Dispatch; status_updates: StatusUpdate[] } | null {
  const dispatches = query<Dispatch>(
    `SELECT d.*, l.shipper, l.pickup_location, l.delivery_location, l.weight, l.volume,
            c.name AS carrier_name, c.contact AS carrier_contact
     FROM dispatches d
     LEFT JOIN loads l ON d.load_id = l.id
     LEFT JOIN carriers c ON d.carrier_id = c.id
     WHERE d.id = ${sqlValue(dispatchId)}`
  );

  if (dispatches.length === 0) return null;

  const updates = query<StatusUpdate>(
    `SELECT * FROM status_updates WHERE dispatch_id = ${sqlValue(dispatchId)} ORDER BY timestamp DESC`
  );

  return { dispatch: dispatches[0], status_updates: updates };
}