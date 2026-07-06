// ── Frontend Data Service Layer ─────────────────────────────────────────
// Calls the backend server functions (createServerFn) and falls back to
// inline mock data when the backend isn't available yet.

import type { DashboardStats, Load, Carrier, Dispatch, StatusUpdate, LoadsFilter, CarriersParams } from "./types";

// ── Inline fallback mock data ───────────────────────────────────────────

const MOCK_STATS: DashboardStats = {
  autonomousRate: 87.3,
  hoursSaved: 142,
  onTimeRate: 94.1,
  loadAcceptance: 78.6,
};

const MOCK_LOADS: Load[] = [
  { id: "load-001", shipper: "Acme Corp", pickup_location: "Chicago, IL", delivery_location: "Detroit, MI", weight: 10000, volume: 40, status: "dispatched", created_at: "2026-07-05T08:00:00Z" },
  { id: "load-002", shipper: "Global Goods Co", pickup_location: "New York, NY", delivery_location: "Boston, MA", weight: 3000, volume: 15, status: "in_transit", created_at: "2026-07-05T08:30:00Z" },
  { id: "load-003", shipper: "Fresh Foods Inc", pickup_location: "Chicago, IL", delivery_location: "St. Louis, MO", weight: 8000, volume: 50, status: "pending", created_at: "2026-07-05T09:00:00Z" },
  { id: "load-004", shipper: "Industrial Supply Co", pickup_location: "Los Angeles, CA", delivery_location: "San Francisco, CA", weight: 12000, volume: 35, status: "pending", created_at: "2026-07-05T09:15:00Z" },
  { id: "load-005", shipper: "Retail Direct", pickup_location: "Dallas, TX", delivery_location: "Houston, TX", weight: 6000, volume: 25, status: "delivered", created_at: "2026-07-05T07:00:00Z" },
  { id: "load-006", shipper: "Steelworks LLC", pickup_location: "Pittsburgh, PA", delivery_location: "Cleveland, OH", weight: 22000, volume: 60, status: "dispatched", created_at: "2026-07-05T08:45:00Z" },
  { id: "load-007", shipper: "Fresh Produce Co", pickup_location: "Miami, FL", delivery_location: "Orlando, FL", weight: 5000, volume: 30, status: "pending", created_at: "2026-07-05T10:00:00Z" },
  { id: "load-008", shipper: "Auto Parts Inc", pickup_location: "Nashville, TN", delivery_location: "Atlanta, GA", weight: 15000, volume: 45, status: "delivered", created_at: "2026-07-05T06:30:00Z" },
];

const MOCK_CARRIERS: Carrier[] = [
  { id: "car-001", name: "Swift Haulage", contact: "dispatch@swifthaulage.com", capacity_kg: 20000, capacity_m3: 80, service_areas: ["Chicago", "Detroit", "Indianapolis", "Milwaukee"], status: "active", rating: 4.8 },
  { id: "car-002", name: "Midwest Freight Lines", contact: "ops@midwestfreight.com", capacity_kg: 15000, capacity_m3: 60, service_areas: ["Chicago", "St. Louis", "Kansas City", "Omaha"], status: "active", rating: 4.6 },
  { id: "car-003", name: "Coast-to-Coast Logistics", contact: "dispatcher@c2clogistics.com", capacity_kg: 25000, capacity_m3: 90, service_areas: ["New York", "Boston", "Los Angeles", "San Francisco", "Seattle"], status: "active", rating: 4.9 },
  { id: "car-004", name: "Last Mile Express", contact: "info@lastmilex.com", capacity_kg: 5000, capacity_m3: 30, service_areas: ["Chicago", "Aurora", "Naperville", "Joliet"], status: "active", rating: 4.3 },
  { id: "car-005", name: "Bulk Transport Inc", contact: "ops@bulktransport.com", capacity_kg: 40000, capacity_m3: 100, service_areas: ["Dallas", "Houston", "Austin", "San Antonio", "Phoenix"], status: "active", rating: 4.7 },
  { id: "car-006", name: "Pacific Carrier Co.", contact: "dispatch@paccarrier.com", capacity_kg: 18000, capacity_m3: 70, service_areas: ["Portland", "Seattle", "Vancouver"], status: "inactive", rating: 4.5 },
  { id: "car-007", name: "Southern Express", contact: "ops@southernexpress.com", capacity_kg: 12000, capacity_m3: 50, service_areas: ["Atlanta", "Birmingham", "Nashville", "Charlotte"], status: "active", rating: 4.4 },
  { id: "car-008", name: "East Coast Haulers", contact: "dispatch@echaulers.com", capacity_kg: 16000, capacity_m3: 65, service_areas: ["Boston", "New York", "Philadelphia", "Washington DC"], status: "active", rating: 4.2 },
];

const MOCK_DISPATCHES: Dispatch[] = [
  { id: "disp-001", load_id: "load-001", carrier_id: "car-001", status: "scheduled", offered_at: "2026-07-05T09:05:00Z", accepted_at: "2026-07-05T09:15:00Z", shipper: "Acme Corp", pickup_location: "Chicago, IL", delivery_location: "Detroit, MI", carrier_name: "Swift Haulage" },
  { id: "disp-002", load_id: "load-002", carrier_id: "car-003", status: "in_transit", offered_at: "2026-07-05T09:35:00Z", accepted_at: "2026-07-05T09:50:00Z", pickup_at: "2026-07-06T06:15:00Z", shipper: "Global Goods Co", pickup_location: "New York, NY", delivery_location: "Boston, MA", carrier_name: "Coast-to-Coast Logistics" },
  { id: "disp-003", load_id: "load-003", carrier_id: "car-002", status: "offered", offered_at: "2026-07-05T10:05:00Z", shipper: "Fresh Foods Inc", pickup_location: "Chicago, IL", delivery_location: "St. Louis, MO", carrier_name: "Midwest Freight Lines" },
  { id: "disp-004", load_id: "load-006", carrier_id: "car-005", status: "accepted", offered_at: "2026-07-05T10:30:00Z", accepted_at: "2026-07-05T10:45:00Z", shipper: "Steelworks LLC", pickup_location: "Pittsburgh, PA", delivery_location: "Cleveland, OH", carrier_name: "Bulk Transport Inc" },
  { id: "disp-005", load_id: "load-005", carrier_id: "car-001", status: "delivered", offered_at: "2026-07-05T07:15:00Z", accepted_at: "2026-07-05T07:30:00Z", delivered_at: "2026-07-05T14:00:00Z", shipper: "Retail Direct", pickup_location: "Dallas, TX", delivery_location: "Houston, TX", carrier_name: "Swift Haulage" },
  { id: "disp-006", load_id: "load-004", carrier_id: "car-003", status: "pending", shipper: "Industrial Supply Co", pickup_location: "Los Angeles, CA", delivery_location: "San Francisco, CA", carrier_name: "Coast-to-Coast Logistics" },
];

// ── API helper ──────────────────────────────────────────────────────────

async function apiFetch<T>(path: string): Promise<T | null> {
  try {
    const res = await fetch(path);
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

// ── Data service functions (API-first, mock fallback) ───────────────────

export async function getDashboardStats(): Promise<DashboardStats> {
  // Try the backend API first
  const data = await apiFetch<DashboardStats>("/api/stats");
  if (data) return data;
  return MOCK_STATS;
}

export async function getLoads(filters?: LoadsFilter): Promise<Load[]> {
  const params = new URLSearchParams();
  if (filters?.status) params.set("status", filters.status);
  if (filters?.search) params.set("search", filters.search);
  const qs = params.toString();
  const data = await apiFetch<Load[]>(`/api/loads${qs ? `?${qs}` : ""}`);
  if (data) return data;

  // Fallback: filter mock data client-side
  let result = [...MOCK_LOADS];
  if (filters?.status) {
    result = result.filter((l) => l.status === filters.status);
  }
  if (filters?.search) {
    const q = filters.search.toLowerCase();
    result = result.filter(
      (l) =>
        l.shipper.toLowerCase().includes(q) ||
        l.pickup_location.toLowerCase().includes(q) ||
        l.delivery_location.toLowerCase().includes(q) ||
        l.id.toLowerCase().includes(q),
    );
  }
  return result;
}

export async function getCarriers(params?: CarriersParams): Promise<Carrier[]> {
  const qs = new URLSearchParams();
  if (params?.from) qs.set("from", params.from);
  if (params?.to) qs.set("to", params.to);
  if (params?.weight) qs.set("weight", String(params.weight));
  const query = qs.toString();
  const data = await apiFetch<Carrier[]>(`/api/carriers/available${query ? `?${query}` : ""}`);
  if (data) return data;

  return [...MOCK_CARRIERS]
    .filter((c) => c.status === "active")
    .sort((a, b) => b.rating - a.rating);
}

export async function getDispatches(): Promise<Dispatch[]> {
  const data = await apiFetch<Dispatch[]>("/api/dispatches");
  if (data) return data;

  return [...MOCK_DISPATCHES].sort((a, b) => {
    const aTime = a.offered_at ?? "";
    const bTime = b.offered_at ?? "";
    return bTime.localeCompare(aTime);
  });
}

export async function getDispatchStatus(dispatchId: string): Promise<StatusUpdate[]> {
  const data = await apiFetch<StatusUpdate[]>(`/api/dispatches/${dispatchId}/status`);
  return data ?? [];
}

// ── Dispatch Detail ────────────────────────────────────────────────────

export interface DispatchDetail {
  dispatch: Dispatch & { weight?: number; volume?: number; carrier_contact?: string };
  status_updates: StatusUpdate[];
}

export async function getDispatchDetail(dispatchId: string): Promise<DispatchDetail | null> {
  try {
    const res = await fetch(`/api/dispatches/${dispatchId}/status`);
    if (!res.ok) return null;
    return await res.json() as DispatchDetail;
  } catch {
    return null;
  }
}

// ── New order submission ─────────────────────────────────────────────────

export interface OrderSubmission {
  shipper: string;
  pickup_location: string;
  delivery_location: string;
  weight?: number;
  volume?: number;
  required_by?: string;
}

export interface OrderResult {
  id: string;
  shipper: string;
  pickup_location: string;
  delivery_location: string;
  weight: number;
  volume: number;
  required_by: string | null;
  status: string;
  created_at: string;
  matches: CarrierMatch[];
}

export interface CarrierMatch {
  id: string;
  name: string;
  contact: string;
  capacity_kg: number;
  capacity_m3: number;
  service_areas: string[];
  rating: number;
  score: number;
  reasons: string[];
}

export async function submitOrder(order: OrderSubmission): Promise<OrderResult | { error: string }> {
  try {
    const res = await fetch("/api/orders", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(order),
    });
    return await res.json();
  } catch {
    return { error: "Failed to submit order. Please try again." };
  }
}

export type { DashboardStats, Load, Carrier, Dispatch, StatusUpdate, LoadsFilter, CarriersParams } from "./types";