import { createFileRoute, Link } from "@tanstack/react-router";
import { getDispatchDetail } from "~/lib/data-service";
import type { DispatchDetail } from "~/lib/data-service";

export const Route = createFileRoute("/dispatches/$id")({
  loader: async ({ params }) => {
    return getDispatchDetail(params.id);
  },
  component: DispatchDetailPage,
});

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
  const display = status === "in_transit" ? "In Transit" : status.charAt(0).toUpperCase() + status.slice(1);
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${colors[status] ?? "bg-gray-100 text-gray-600"}`}>
      {display}
    </span>
  );
}

function TimelineDot({ eventType, isLast }: { eventType: string; isLast: boolean }) {
  const dotColors: Record<string, string> = {
    picked_up: "bg-blue-500",
    en_route: "bg-amber-500",
    delivered: "bg-green-500",
    delayed: "bg-red-500",
    exception: "bg-red-500",
  };
  return (
    <div className="flex flex-col items-center">
      <div className={`h-4 w-4 rounded-full ${dotColors[eventType] ?? "bg-gray-400"} ring-2 ring-white z-10`} />
      {!isLast && <div className="w-0.5 flex-1 bg-gray-200 -mt-0.5" />}
    </div>
  );
}

function formatTimestamp(ts: string): string {
  const d = new Date(ts);
  return d.toLocaleString("en-US", {
    month: "short", day: "numeric", hour: "numeric", minute: "2-digit",
  });
}

function eventLabel(eventType: string): string {
  const labels: Record<string, string> = {
    picked_up: "Picked Up",
    en_route: "En Route",
    delivered: "Delivered",
    delayed: "Delayed",
    exception: "Exception",
  };
  return labels[eventType] ?? eventType;
}

function DispatchDetailPage() {
  const data = Route.useLoaderData();
  if (!data) {
    return (
      <div className="flex min-h-[50dvh] items-center justify-center p-4">
        <div className="text-center">
          <h2 className="text-xl font-bold text-gray-900">Dispatch Not Found</h2>
          <p className="mt-2 text-sm text-gray-500">This dispatch doesn't exist or has been removed.</p>
          <Link to="/dispatches" className="mt-4 inline-block text-sm font-medium text-indigo-600 hover:text-indigo-500">
            ← Back to Dispatches
          </Link>
        </div>
      </div>
    );
  }

  const { dispatch, status_updates } = data;
  const updates = status_updates ?? [];

  return (
    <div className="p-4 md:p-6 lg:p-8">
      <div className="mb-6">
        <Link to="/dispatches" className="text-sm text-indigo-600 hover:text-indigo-500">
          ← Back to Dispatches
        </Link>
      </div>

      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-bold text-gray-900">Dispatch {dispatch.id}</h1>
          <StatusBadge status={dispatch.status} />
        </div>
        <p className="mt-1 text-sm text-gray-500">
          {dispatch.shipper ?? "Unknown shipper"} · {dispatch.pickup_location ?? "?"} → {dispatch.delivery_location ?? "?"}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left column — Details */}
        <div className="space-y-6 lg:col-span-2">
          {/* Load Details */}
          <div className="rounded-xl bg-white p-6 shadow-sm ring-1 ring-gray-200">
            <h2 className="mb-4 text-base font-semibold text-gray-900">Load Details</h2>
            <dl className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <dt className="text-gray-500">Shipper</dt>
                <dd className="font-medium text-gray-900">{dispatch.shipper ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-gray-500">Carrier</dt>
                <dd className="font-medium text-gray-900">{dispatch.carrier_name ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-gray-500">Pickup</dt>
                <dd className="font-medium text-gray-900">{dispatch.pickup_location ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-gray-500">Delivery</dt>
                <dd className="font-medium text-gray-900">{dispatch.delivery_location ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-gray-500">Weight</dt>
                <dd className="font-medium text-gray-900">{dispatch.weight ? `${dispatch.weight} kg` : "—"}</dd>
              </div>
              <div>
                <dt className="text-gray-500">Volume</dt>
                <dd className="font-medium text-gray-900">{dispatch.volume ? `${dispatch.volume} m³` : "—"}</dd>
              </div>
            </dl>
          </div>

          {/* Timeline */}
          <div className="rounded-xl bg-white p-6 shadow-sm ring-1 ring-gray-200">
            <h2 className="mb-4 text-base font-semibold text-gray-900">Status Timeline</h2>
            {updates.length === 0 ? (
              <p className="text-sm text-gray-400">No tracking updates yet.</p>
            ) : (
              <div className="flex gap-4">
                <div className="flex flex-col items-center py-1">
                  {updates.map((u, i) => (
                    <TimelineDot key={u.id} eventType={u.event_type} isLast={i === updates.length - 1} />
                  ))}
                </div>
                <div className="flex-1 space-y-6 py-0.5">
                  {updates.map((u) => (
                    <div key={u.id}>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-gray-900">{eventLabel(u.event_type)}</span>
                        <span className="text-xs text-gray-400">{formatTimestamp(u.timestamp)}</span>
                      </div>
                      {u.location && <p className="text-sm text-gray-600">{u.location}</p>}
                      {u.notes && <p className="mt-0.5 text-xs text-gray-400">{u.notes}</p>}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right column — Key Info */}
        <div className="space-y-6">
          <div className="rounded-xl bg-white p-6 shadow-sm ring-1 ring-gray-200">
            <h2 className="mb-4 text-base font-semibold text-gray-900">Key Info</h2>
            <dl className="space-y-3 text-sm">
              <div className="flex justify-between">
                <dt className="text-gray-500">Offered</dt>
                <dd className="font-medium text-gray-900">{dispatch.offered_at ? formatTimestamp(dispatch.offered_at) : "—"}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-gray-500">Accepted</dt>
                <dd className="font-medium text-gray-900">{dispatch.accepted_at ? formatTimestamp(dispatch.accepted_at) : "—"}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-gray-500">Pickup</dt>
                <dd className="font-medium text-gray-900">{dispatch.pickup_at ? formatTimestamp(dispatch.pickup_at) : "—"}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-gray-500">Delivered</dt>
                <dd className="font-medium text-gray-900">{dispatch.delivered_at ? formatTimestamp(dispatch.delivered_at) : "—"}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-gray-500">Carrier Contact</dt>
                <dd className="font-medium text-gray-900">{dispatch.carrier_contact ?? "—"}</dd>
              </div>
            </dl>
          </div>
        </div>
      </div>
    </div>
  );
}