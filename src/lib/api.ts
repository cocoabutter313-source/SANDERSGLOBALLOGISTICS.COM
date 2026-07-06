import { createServerFn } from "@tanstack/react-start";
import { query, generateId, sqlValue } from "~/lib/db";
import { findBestMatches } from "~/lib/matching";

// ── Dashboard Stats ────────────────────────────────────────────────────
export const getDashboardStats = createServerFn({ method: "GET" }).handler(async () => {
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
});

// ── Order Intake ────────────────────────────────────────────────────
export const createOrder = createServerFn({ method: "POST" }).handler(
  async (data: unknown) => {
    const { shipper, pickup_location, delivery_location, weight, volume, required_by } =
      data as Record<string, unknown>;

    if (!shipper || !pickup_location || !delivery_location) {
      return { error: "shipper, pickup_location, and delivery_location are required" };
    }

    const id = generateId("load");
    const now = new Date().toISOString();
    query(
      `INSERT INTO loads (id, shipper, pickup_location, delivery_location, weight, volume, required_by, status, created_at) VALUES (${sqlValue(id)}, ${sqlValue(shipper)}, ${sqlValue(pickup_location)}, ${sqlValue(delivery_location)}, ${sqlValue(weight)}, ${sqlValue(volume)}, ${sqlValue(required_by)}, 'pending', ${sqlValue(now)})`
    );

    const matches = findBestMatches({
      pickupLocation: pickup_location as string,
      deliveryLocation: delivery_location as string,
      weightKg: Number(weight) || 0,
      volumeM3: Number(volume) || 0,
    });

    return { id, status: "pending", created_at: now, matches };
  }
);

// ── Get Available Carriers ──────────────────────────────────────────
export const getAvailableCarriers = createServerFn({
  method: "GET",
}).handler(async (data: unknown) => {
  const params = data as Record<string, string>;
  const matches = findBestMatches({
    pickupLocation: params.pickup_location || "Chicago, IL",
    deliveryLocation: params.delivery_location || "Detroit, MI",
    weightKg: Number(params.weight) || 10000,
    volumeM3: Number(params.volume) || 40,
  });
  return { carriers: matches };
});

// ── Create Dispatch ─────────────────────────────────────────────────
export const createDispatch = createServerFn({ method: "POST" }).handler(
  async (data: unknown) => {
    const { load_id, carrier_id } = data as Record<string, string>;

    if (!load_id || !carrier_id) {
      return { error: "load_id and carrier_id are required" };
    }

    const loads = query(`SELECT id, status FROM loads WHERE id = ${sqlValue(load_id)}`);
    if (loads.length === 0) return { error: "Load not found" };

    const carriers = query(`SELECT id FROM carriers WHERE id = ${sqlValue(carrier_id)}`);
    if (carriers.length === 0) return { error: "Carrier not found" };

    const id = generateId("disp");
    const now = new Date().toISOString();
    query(`INSERT INTO dispatches (id, load_id, carrier_id, status, offered_at) VALUES (${sqlValue(id)}, ${sqlValue(load_id)}, ${sqlValue(carrier_id)}, 'offered', ${sqlValue(now)})`);
    query(`UPDATE loads SET status = 'dispatched' WHERE id = ${sqlValue(load_id)}`);

    return { id, load_id, carrier_id, status: "offered", offered_at: now };
  }
);

// ── Accept Dispatch ─────────────────────────────────────────────────
export const acceptDispatch = createServerFn({ method: "PUT" }).handler(
  async (data: unknown) => {
    const { dispatch_id, pickup_at } = data as Record<string, string>;
    if (!dispatch_id) return { error: "dispatch_id is required" };

    const dispatches = query(`SELECT id, status FROM dispatches WHERE id = ${sqlValue(dispatch_id)}`);
    if (dispatches.length === 0) return { error: "Dispatch not found" };

    const now = new Date().toISOString();
    const pickup = pickup_at || now;
    query(`UPDATE dispatches SET status = 'accepted', accepted_at = ${sqlValue(now)}, pickup_at = ${sqlValue(pickup)} WHERE id = ${sqlValue(dispatch_id)}`);

    return { id: dispatch_id, status: "accepted", accepted_at: now, pickup_at: pickup };
  }
);

// ── Reject Dispatch ─────────────────────────────────────────────────
export const rejectDispatch = createServerFn({ method: "PUT" }).handler(
  async (data: unknown) => {
    const { dispatch_id } = data as Record<string, string>;
    if (!dispatch_id) return { error: "dispatch_id is required" };

    const dispatches = query(`SELECT id, load_id, status FROM dispatches WHERE id = ${sqlValue(dispatch_id)}`);
    if (dispatches.length === 0) return { error: "Dispatch not found" };

    query(`UPDATE dispatches SET status = 'cancelled' WHERE id = ${sqlValue(dispatch_id)}`);
    query(`UPDATE loads SET status = 'pending' WHERE id = ${sqlValue((dispatches[0] as Record<string, unknown>).load_id)}`);

    return { id: dispatch_id, status: "cancelled" };
  }
);

// ── Get Dispatch Status ─────────────────────────────────────────────
export const getDispatchStatus = createServerFn({ method: "GET" }).handler(
  async (data: unknown) => {
    const { dispatch_id } = data as Record<string, string>;
    if (!dispatch_id) return { error: "dispatch_id is required" };

    const dispatches = query(
      `SELECT d.*, l.shipper, l.pickup_location, l.delivery_location, l.weight, l.volume,
              c.name AS carrier_name, c.contact AS carrier_contact
       FROM dispatches d
       LEFT JOIN loads l ON d.load_id = l.id
       LEFT JOIN carriers c ON d.carrier_id = c.id
       WHERE d.id = ${sqlValue(dispatch_id)}`
    );

    if (dispatches.length === 0) return { error: "Dispatch not found" };

    const updates = query(
      `SELECT * FROM status_updates WHERE dispatch_id = ${sqlValue(dispatch_id)} ORDER BY timestamp DESC`
    );

    return { dispatch: dispatches[0], status_updates: updates };
  }
);

// ── List Endpoints ──────────────────────────────────────────────────
export const listDispatches = createServerFn({ method: "GET" }).handler(async () => {
  return query(
    `SELECT d.id, d.status, d.offered_at, d.accepted_at, d.pickup_at, d.delivered_at,
            l.id AS load_id, l.shipper, l.pickup_location, l.delivery_location,
            c.name AS carrier_name
     FROM dispatches d
     LEFT JOIN loads l ON d.load_id = l.id
     LEFT JOIN carriers c ON d.carrier_id = c.id
     ORDER BY d.offered_at DESC`
  );
});

export const listLoads = createServerFn({ method: "GET" }).handler(async () => {
  return query("SELECT * FROM loads ORDER BY created_at DESC");
});

export const listCarriers = createServerFn({ method: "GET" }).handler(async () => {
  return query("SELECT * FROM carriers ORDER BY name");
});