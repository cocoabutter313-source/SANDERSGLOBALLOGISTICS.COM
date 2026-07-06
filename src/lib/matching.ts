import { query } from "./db";

export interface CarrierScore {
  carrierId: string;
  name: string;
  contact: string;
  capacityKg: number;
  capacityM3: number;
  score: number; // 0-100, higher is better
  reasons: string[];
}

interface MatchParams {
  pickupLocation: string;
  deliveryLocation: string;
  weightKg: number;
  volumeM3: number;
}

/**
 * Carrier matching engine.
 * Scores carriers based on:
 * 1. Service area coverage (pickup + delivery) — 40 points
 * 2. Capacity fit (weight + volume) — 30 points
 * 3. Availability (active + not overloaded) — 20 points
 * 4. Quick response (current load count) — 10 points
 */
export function findBestMatches(params: MatchParams, limit = 5): CarrierScore[] {
  const carriers = query<Record<string, unknown>>(
    "SELECT * FROM carriers WHERE status = 'active'"
  );

  // Get active dispatch counts per carrier
  const dispatchCounts = query<Record<string, unknown>>(
    `SELECT carrier_id, COUNT(*) as cnt FROM dispatches
     WHERE status IN ('offered','accepted','scheduled','in_transit')
     GROUP BY carrier_id`
  );
  const loadMap = new Map<string, number>();
  for (const row of dispatchCounts) {
    loadMap.set(row.carrier_id as string, row.cnt as number);
  }

  const scored: CarrierScore[] = carriers.map((c) => {
    let score = 0;
    const reasons: string[] = [];
    const areas: string[] = JSON.parse((c.service_areas as string) || "[]");

    // 1. Service area coverage (40 pts max)
    const pickupCovered = areas.some((a) =>
      params.pickupLocation.toLowerCase().includes(a.toLowerCase()) ||
      a.toLowerCase().includes(extractCity(params.pickupLocation).toLowerCase())
    );
    const deliveryCovered = areas.some((a) =>
      params.deliveryLocation.toLowerCase().includes(a.toLowerCase()) ||
      a.toLowerCase().includes(extractCity(params.deliveryLocation).toLowerCase())
    );

    if (pickupCovered && deliveryCovered) {
      score += 40;
      reasons.push("Covers both pickup and delivery areas");
    } else if (pickupCovered) {
      score += 20;
      reasons.push("Covers pickup area");
    } else if (deliveryCovered) {
      score += 15;
      reasons.push("Covers delivery area");
    } else {
      reasons.push("Service area does not match");
    }

    // 2. Capacity fit (30 pts max)
    const kgCapacity = c.capacity_kg as number || Infinity;
    const m3Capacity = c.capacity_m3 as number || Infinity;

    if (params.weightKg <= kgCapacity && params.volumeM3 <= m3Capacity) {
      const kgRatio = params.weightKg / kgCapacity;
      const m3Ratio = params.volumeM3 / m3Capacity;
      // Higher score for good fit (load uses 20-80% capacity)
      if (kgRatio <= 0.2 && m3Ratio <= 0.2) {
        score += 20;
        reasons.push("Load well within capacity");
      } else if (kgRatio <= 0.8 && m3Ratio <= 0.8) {
        score += 30;
        reasons.push("Good capacity fit");
      } else {
        score += 25;
        reasons.push("Adequate capacity");
      }
    } else {
      const overKg = params.weightKg > kgCapacity;
      const overM3 = params.volumeM3 > m3Capacity;
      score += 5;
      reasons.push(`Limited capacity${overKg ? " (over weight)" : ""}${overM3 ? " (over volume)" : ""}`);
    }

    // 3. Availability (20 pts max)
    const activeLoads = loadMap.get(c.id as string) || 0;
    if (activeLoads === 0) {
      score += 20;
      reasons.push("No active dispatches — immediately available");
    } else if (activeLoads <= 2) {
      score += 15;
      reasons.push(`Lightly loaded (${activeLoads} active)`);
    } else if (activeLoads <= 5) {
      score += 10;
      reasons.push(`Moderately loaded (${activeLoads} active)`);
    } else {
      score += 5;
      reasons.push(`Heavily loaded (${activeLoads} active)`);
    }

    // 4. Service area breadth (10 pts)
    if (areas.length >= 5) {
      score += 10;
      reasons.push("Broad service area coverage");
    } else if (areas.length >= 3) {
      score += 5;
      reasons.push("Regional coverage");
    }

    return {
      carrierId: c.id as string,
      name: c.name as string,
      contact: c.contact as string,
      capacityKg: kgCapacity,
      capacityM3: m3Capacity,
      score,
      reasons,
    };
  });

  // Sort by score descending
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit);
}

function extractCity(location: string): string {
  // Extract city from "City, State" format
  const parts = location.split(",");
  return parts[0]?.trim() || location.trim();
}