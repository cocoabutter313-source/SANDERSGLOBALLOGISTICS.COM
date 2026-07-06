import { createFileRoute } from "@tanstack/react-router";
import { getDashboardStats, getDispatches } from "~/lib/data-service";
import type { DashboardStats, Dispatch } from "~/lib/data-service";

export const Route = createFileRoute("/dashboard")({
  loader: async () => {
    const [stats, dispatches] = await Promise.all([
      getDashboardStats(),
      getDispatches(),
    ]);
    return { stats, dispatches };
  },
  component: DashboardPage,
});

// ── Helpers ─────────────────────────────────────────────────────────────

function formatStat(value: number, type: "percent" | "hours"): string {
  if (type === "percent") return `${value.toFixed(1)}%`;
  return String(Math.round(value));
}

function statTrend(current: number, baseline: number): { delta: string; positive: boolean } {
  const diff = current - baseline;
  const sign = diff >= 0 ? "+" : "";
  return {
    delta: `${sign}${diff.toFixed(1)}${baseline > 10 ? "" : "%"}`,
    positive: diff >= 0,
  };
}

// Baseline values for trend calculation
const BASELINE = { autonomousRate: 82, hoursSaved: 124, onTimeRate: 92.8, loadAcceptance: 80.7 };

const KPI_DEFS = [
  { key: "autonomousRate" as const, label: "Autonomous Dispatch Rate", type: "percent" as const, subtitle: "of loads dispatched without human touch" },
  { key: "hoursSaved" as const, label: "Dispatcher Hours Saved", type: "hours" as const, subtitle: "hours reclaimed this week" },
  { key: "onTimeRate" as const, label: "On-Time Pickup & Delivery", type: "percent" as const, subtitle: "service quality benchmark" },
  { key: "loadAcceptance" as const, label: "Load Acceptance Rate", type: "percent" as const, subtitle: "of offered loads accepted by carriers" },
];

function StatusBadge({ status }: { status: string }) {
  const colors: Record<string, string> = {
    scheduled: "bg-blue-100 text-blue-700",
    in_transit: "bg-amber-100 text-amber-700",
    delivered: "bg-green-100 text-green-700",
    offered: "bg-purple-100 text-purple-700",
    accepted: "bg-emerald-100 text-emerald-700",
    pending: "bg-gray-100 text-gray-600",
    cancelled: "bg-red-100 text-red-700",
  };
  const dotColors: Record<string, string> = {
    scheduled: "status-dot--active",
    in_transit: "status-dot--pending",
    delivered: "status-dot--active",
    offered: "status-dot--pending",
    accepted: "status-dot--active",
    pending: "status-dot--pending",
  };
  const display = status === "in_transit" ? "In Transit" : status.charAt(0).toUpperCase() + status.slice(1);
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${colors[status] ?? "bg-gray-100 text-gray-600"}`}>
      <span className={`status-dot ${dotColors[status] ?? "status-dot--pending"}`} />
      {display}
    </span>
  );
}

// ── Component ───────────────────────────────────────────────────────────

function DashboardPage() {
  const { stats, dispatches } = Route.useLoaderData();

  // Limit to 5 most recent
  const recent = dispatches.slice(0, 5);

  return (
    <div className="p-4 md:p-6 lg:p-8">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900">Dispatch Overview</h1>
        <p className="mt-1 text-sm text-gray-500">
          Real-time summary of today's operations
        </p>
      </div>

      {/* KPI Cards */}
      <div className="mb-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {KPI_DEFS.map((kpi) => {
          const value = stats[kpi.key];
          const baseline = BASELINE[kpi.key];
          const trend = statTrend(value, baseline);
          return (
            <div key={kpi.key} className="kpi-card">
              <p className="text-xs font-medium uppercase tracking-wide text-gray-500">
                {kpi.label}
              </p>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-3xl font-bold text-gray-900">
                  {formatStat(value, kpi.type)}
                </span>
                <span className={`text-sm font-medium ${trend.positive ? "text-green-600" : "text-red-500"}`}>
                  {trend.delta}
                </span>
              </div>
              <p className="mt-1 text-xs text-gray-400">{kpi.subtitle}</p>
            </div>
          );
        })}
      </div>

      {/* Recent Dispatches Table */}
      <div className="rounded-xl bg-white shadow-sm ring-1 ring-gray-200">
        <div className="flex items-center justify-between border-b border-gray-200 px-6 py-4">
          <h2 className="text-base font-semibold text-gray-900">Recent Dispatches</h2>
          <span className="text-xs text-gray-400">Updated in real-time</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-gray-100 text-xs font-medium uppercase tracking-wider text-gray-500">
                <th className="px-6 py-3">Dispatch</th>
                <th className="px-6 py-3">Origin</th>
                <th className="px-6 py-3">Destination</th>
                <th className="px-6 py-3">Status</th>
                <th className="px-6 py-3">Carrier</th>
              </tr>
            </thead>
            <tbody>
              {recent.map((d) => (
                <tr key={d.id} className="border-b border-gray-50 last:border-0 hover:bg-gray-50">
                  <td className="px-6 py-3.5 font-medium text-indigo-600">{d.id}</td>
                  <td className="px-6 py-3.5 text-gray-700">{d.pickup_location ?? "—"}</td>
                  <td className="px-6 py-3.5 text-gray-700">{d.delivery_location ?? "—"}</td>
                  <td className="px-6 py-3.5"><StatusBadge status={d.status} /></td>
                  <td className="px-6 py-3.5 text-gray-700">{d.carrier_name ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}