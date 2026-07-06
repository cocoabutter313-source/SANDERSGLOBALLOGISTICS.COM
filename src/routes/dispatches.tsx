import { createFileRoute, Link } from "@tanstack/react-router";
import { getDispatches } from "~/lib/data-service";
import type { Dispatch } from "~/lib/data-service";

export const Route = createFileRoute("/dispatches")({
  loader: async () => {
    const dispatches = await getDispatches();
    return { dispatches };
  },
  component: DispatchesPage,
});

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    offered: "bg-blue-100 text-blue-700",
    accepted: "bg-green-100 text-green-700",
    scheduled: "bg-purple-100 text-purple-700",
    in_transit: "bg-amber-100 text-amber-700",
    delivered: "bg-green-100 text-green-700 ring-1 ring-green-300",
    pending: "bg-gray-100 text-gray-600",
    cancelled: "bg-red-100 text-red-700",
  };
  const dot: Record<string, string> = {
    offered: "status-dot--pending",
    accepted: "status-dot--active",
    scheduled: "status-dot--active",
    in_transit: "status-dot--pending",
    delivered: "status-dot--active",
    pending: "status-dot--pending",
    cancelled: "status-dot--error",
  };
  const display = status === "in_transit" ? "In Transit" : status.charAt(0).toUpperCase() + status.slice(1);
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${styles[status] ?? "bg-gray-100 text-gray-600"}`}>
      <span className={`status-dot ${dot[status] ?? ""}`} />
      {display}
    </span>
  );
}

function formatTime(iso?: string): string {
  if (!iso) return "—";
  const date = new Date(iso);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return "just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ${diffMin % 60}m ago`;
  return date.toLocaleDateString();
}

function DispatchesPage() {
  const { dispatches } = Route.useLoaderData();

  const active = dispatches.filter((d) => !["delivered", "cancelled"].includes(d.status)).length;
  const offered = dispatches.filter((d) => d.status === "offered").length;
  const accepted = dispatches.filter((d) => d.status === "accepted").length;
  const pending = dispatches.filter((d) => d.status === "pending").length;

  return (
    <div className="p-4 md:p-6 lg:p-8">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900">Dispatch Monitor</h1>
        <p className="mt-1 text-sm text-gray-500">
          Real-time view of active dispatches, offers, and acceptances
        </p>
      </div>

      {/* Summary bar */}
      <div className="mb-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-lg bg-white px-4 py-3 shadow-sm ring-1 ring-gray-200">
          <p className="text-xs text-gray-500">Active Dispatches</p>
          <p className="mt-1 text-2xl font-bold text-gray-900">{active}</p>
        </div>
        <div className="rounded-lg bg-white px-4 py-3 shadow-sm ring-1 ring-gray-200">
          <p className="text-xs text-gray-500">Offers Sent</p>
          <p className="mt-1 text-2xl font-bold text-blue-600">{offered}</p>
        </div>
        <div className="rounded-lg bg-white px-4 py-3 shadow-sm ring-1 ring-gray-200">
          <p className="text-xs text-gray-500">Accepted</p>
          <p className="mt-1 text-2xl font-bold text-green-600">{accepted}</p>
        </div>
        <div className="rounded-lg bg-white px-4 py-3 shadow-sm ring-1 ring-gray-200">
          <p className="text-xs text-gray-500">Pending Response</p>
          <p className="mt-1 text-2xl font-bold text-amber-600">{pending + offered}</p>
        </div>
      </div>

      {/* Dispatch timeline/table */}
      <div className="rounded-xl bg-white shadow-sm ring-1 ring-gray-200">
        <div className="flex items-center justify-between border-b border-gray-200 px-6 py-4">
          <h2 className="text-base font-semibold text-gray-900">All Dispatches</h2>
          <span className="flex items-center gap-2 text-xs text-gray-400">
            <span className="status-dot status-dot--active" />
            Live
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-gray-100 text-xs font-medium uppercase tracking-wider text-gray-500">
                <th className="px-6 py-3">Dispatch ID</th>
                <th className="px-6 py-3">Load</th>
                <th className="px-6 py-3">Origin</th>
                <th className="px-6 py-3">Destination</th>
                <th className="px-6 py-3">Carrier</th>
                <th className="px-6 py-3">Status</th>
                <th className="px-6 py-3">Time</th>
              </tr>
            </thead>
            <tbody>
              {dispatches.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center text-sm text-gray-400">
                    No dispatches found.
                  </td>
                </tr>
              ) : (
                dispatches.map((dsp) => (
                  <tr key={dsp.id} className="border-b border-gray-50 last:border-0 hover:bg-gray-50">
                    <td className="px-6 py-3.5 font-medium"><Link to="/dispatches/$id" params={{ id: dsp.id }} className="text-indigo-600 hover:text-indigo-800 hover:underline">{dsp.id}</Link></td>
                    <td className="px-6 py-3.5 text-gray-700">{dsp.load_id}</td>
                    <td className="px-6 py-3.5 text-gray-700">{dsp.pickup_location ?? "—"}</td>
                    <td className="px-6 py-3.5 text-gray-700">{dsp.delivery_location ?? "—"}</td>
                    <td className="px-6 py-3.5 text-gray-700">{dsp.carrier_name ?? "—"}</td>
                    <td className="px-6 py-3.5"><StatusBadge status={dsp.status} /></td>
                    <td className="px-6 py-3.5 text-gray-500">{formatTime(dsp.offered_at ?? dsp.created_at)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}