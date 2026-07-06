// ── Shared type definitions for SGL Dispatch AI ─────────────────────────

export interface DashboardStats {
  autonomousRate: number;
  hoursSaved: number;
  onTimeRate: number;
  loadAcceptance: number;
}

export interface Load {
  id: string;
  shipper: string;
  pickup_location: string;
  delivery_location: string;
  weight: number;
  volume: number;
  required_by?: string;
  status: "pending" | "dispatched" | "in_transit" | "delivered" | "cancelled";
  created_at: string;
}

export interface Carrier {
  id: string;
  name: string;
  contact?: string;
  capacity_kg: number;
  capacity_m3: number;
  service_areas: string[];
  status: "active" | "inactive" | "suspended";
  rating: number;
}

export interface Dispatch {
  id: string;
  load_id: string;
  carrier_id: string;
  status: "pending" | "offered" | "accepted" | "scheduled" | "in_transit" | "delivered" | "cancelled";
  offered_at?: string;
  accepted_at?: string;
  pickup_at?: string;
  delivered_at?: string;
  created_at?: string;
  // Joined fields from backend
  shipper?: string;
  pickup_location?: string;
  delivery_location?: string;
  carrier_name?: string;
  carrier_contact?: string;
}

export interface StatusUpdate {
  id: string;
  dispatch_id: string;
  event_type: "picked_up" | "en_route" | "delivered" | "delayed" | "exception";
  location?: string;
  notes?: string;
  timestamp: string;
}

export interface LoadsFilter {
  status?: string;
  search?: string;
}

export interface CarriersParams {
  from?: string;
  to?: string;
  weight?: number;
}