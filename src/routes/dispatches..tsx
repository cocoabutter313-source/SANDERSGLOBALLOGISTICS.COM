import { createFileRoute, Link } from "@tanstack/react-router";
import { getDispatchDetail } from "~/lib/data-service";
import type { DispatchDetail } from "~/lib/data-service";

export const Route = createFileRoute("/dispatches/$id")({
  loader: async ({ params }) => {
    const detail = await getDispatchDetail(params.id);
    return { detail, id: params.id };
  },
  component: DispatchDetailPage,
  notFoundComponent: () => (
    <div className="flex min-h-[60dvh] items-center justify-center">
      <div className="text-center">
        <h2 className="text-xl font-bold text-gray-900">Dispatch Not Found</h2>
        <p className="mt-1 text-sm text-gray-500">The requested dispatch could not be found.</p>
        <Link to="/dispatches" className="mt-4 inline-block text-sm font-medium text-indigo-600 hover:text-indigo-500">
          Back to Dispatches
        </Link>
      </div>
    </div>
  ),
  component: DispatchDetailPage,
});

// ── Status helpers ─────────────────────────────────────────────────────

const STATUS_STYLES: Record<string, string> = {
  pending: "bg-gray-100 text-gray-600",
  offered: "bg-blue-100 text-blue-700",
  accepted: "bg-emerald-100 text-emerald-700",
  scheduled: "bg-purple-100 text-purple-700",
  in_transit: "bg-amber-100 text-amber-700",
  delivered: "bg-green-100 text-green-700 ring-1 ring-green-300",
  cancelled: "bg-red-100 text-red-700",
};

const STATUS_DOTS: Record<string, string> = {
  pending: "status-dot--pending",
  offered: "status-dot--pending",
  accepted: "status-dot--active",
  scheduled: "status-dot--active",
  in_transit: "status-dot--pending",
  delivered: "status-dot--active",
  cancelled: "status-dot--error",
};

function StatusBadge({ status }: { status: string }) {
  const display = status === "in_transit" ? "In Transit" : status.charAt(0).toUpperCase() + status.slice(1);
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_STYLES[status] ?? "bg-gray-100 text-gray-600"}`}>
      <span className={`status-dot ${STATUS_DOTS[status] ?? "status-dot--pending"}`} />
      {display}
    </span>
  );
}

const EVENT_LABELS: Record<string, string> = {
  picked_up: "Picked Up",
  en_route: "En Route",
  delivered: "Delivered",
  delayed: "Delayed",
  exception: "Exception",
};

const EVENT_ICONS: Record<string, string> = {
  picked_up: "M9 5l7 7-7 7",
  en_route: "M13 10V3L4 14h7v7l9-11h-7z",
  delivered: "M5 13l4 4L19 7",
  delayed: "M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z",
  exception: "M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z",
};

const EVENT_COLORS: Record<string, string> = {
  picked_up: "bg-blue-500",
  en_route: "bg-amber-500",
  delivered: "bg-green-500",
  delayed: "bg-red-500",
  exception: "bg-red-500",
};

// ── Component ──────────────────────────────────────────────────────────

function DispatchDetailPage() {
  const { detail, id } = Route.useLoaderData();

  if (!detail) {
    return (
      <div className="flex min-h-[60dvh] items-center justify-center">
        <div className="text-center">
          <h2 className="text-xl font-bold text-gray-900">Dispatch Not Found</h2>
          <p className="mt-1 text-sm text-gray-500">The requested dispatch could not be found.</p>
          <Link to="/dispatches" className="mt-4 inline-block text-sm font-medium text-indigo-600 hover:text-indigo-500">
            Back to Dispatches
          </Link>
        </div>
      </div>
    );
  }

  const { dispatch, status_updates } = detail;

  function formatTime(iso: string | null | undefined): string {
    if (!iso) return "—";
    return new Date(iso).toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  function formatDate(iso: string | null | undefined): string {
    if (!iso) return "—";
    return new Date(iso).toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  }

  return (
    <div className="p-4 md:p-6 lg:p-8">
      <div className="mx-auto max-w-4xl">
        {/* Breadcrumb */}
        <div className="mb-6">
          <Link to="/dispatches" className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-indigo-600">
            <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
            </svg>
            Back to Dispatches
          </Link>
        </div>

        {/* Header */}
        <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold text-gray-900">{id}</h1>
              <StatusBadge status={dispatch.status} />
            </div>
            <p className="mt-1 text-sm text-gray-500">
              {dispatch.shipper} &middot; {dispatch.pickup_location} &rarr; {dispatch.delivery_location}
            </p>
          </div>
        </div>

        {/* Summary cards grid */}
        <div className="mb-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {/* Shipper info */}
          <div className="rounded-xl bg-white p-5 shadow-sm ring-1 ring-gray-200">
            <p className="text-xs font-medium uppercase tracking-wide text-gray-500">Shipper</p>
            <p className="mt-2 text-sm font-semibold text-gray-900">{dispatch.shipper}</p>
            <p className="mt-0.5 text-xs text-gray-400">Load {dispatch.load_id}</p>
          </div>

          {/* Route */}
          <div className="rounded-xl bg-white p-5 shadow-sm ring-1 ring-gray-200">
            <p className="text-xs font-medium uppercase tracking-wide text-gray-500">Route</p>
            <p className="mt-2 text-sm font-semibold text-gray-900">{dispatch.pickup_location}</p>
            <div className="mt-1 flex items-center gap-1 text-xs text-gray-400">
              <span className="block h-px flex-1 bg-gray-300" />
              <span>&rarr;</span>
              <span className="block h-px flex-1 bg-gray-300" />
            </div>
            <p className="mt-1 text-sm font-semibold text-gray-900">{dispatch.delivery_location}</p>
          </div>

          {/* Carrier */}
          <div className="rounded-xl bg-white p-5 shadow-sm ring-1 ring-gray-200">
            <p className="text-xs font-medium uppercase tracking-wide text-gray-500">Carrier</p>
            <p className="mt-2 text-sm font-semibold text-gray-900">{dispatch.carrier_name ?? "—"}</p>
            {dispatch.carrier_contact && (
              <p className="mt-0.5 text-xs text-gray-400">{dispatch.carrier_contact}</p>
            )}
          </div>
        </div>

        {/* Timeline section */}
        <div className="mb-8 rounded-xl bg-white shadow-sm ring-1 ring-gray-200">
          <div className="border-b border-gray-200 px-6 py-4">
            <h2 className="text-base font-semibold text-gray-900">Status Timeline</h2>
          </div>

          {/* Timeline entries */}
          <div className="px-6 py-5">
            {/* Initial event — dispatch created */}
            <div className="relative pb-8">
              <div className="flex items-start gap-4">
                <div className="relative flex flex-col items-center">
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gray-100 ring-2 ring-white">
                    <svg className="h-4 w-4 text-gray-500" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                    </svg>
                  </div>
                  <div className="mt-1 h-full w-0.5 bg-gray-200" />
                </div>
                <div className="flex-1 pb-4">
                  <p className="text-sm font-medium text-gray-900">Dispatch Created</p>
                  <p className="mt-0.5 text-xs text-gray-500">
                    {dispatch.offered_at ? formatTime(dispatch.offered_at) : "—"}
                  </p>
                  <p className="mt-0.5 text-xs text-gray-400">
                    Load {dispatch.load_id} offered to {dispatch.carrier_name ?? "carrier"}
                  </p>
                </div>
              </div>
            </div>

            {/* Accepted */}
            {dispatch.accepted_at && (
              <div className="relative pb-8">
                <div className="flex items-start gap-4">
                  <div className="relative flex flex-col items-center">
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-100 ring-2 ring-white">
                      <svg className="h-4 w-4 text-emerald-600" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                      </svg>
                    </div>
                    <div className="mt-1 h-full w-0.5 bg-gray-200" />
                  </div>
                  <div className="flex-1 pb-4">
                    <p className="text-sm font-medium text-gray-900">Accepted</p>
                    <p className="mt-0.5 text-xs text-gray-500">{formatTime(dispatch.accepted_at)}</p>
                    <p className="mt-0.5 text-xs text-gray-400">
                      {dispatch.carrier_name ?? "Carrier"} accepted the load
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Scheduled with pickup time */}
            {dispatch.pickup_at && (
              <div className="relative pb-8">
                <div className="flex items-start gap-4">
                  <div className="relative flex flex-col items-center">
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-purple-100 ring-2 ring-white">
                      <svg className="h-4 w-4 text-purple-600" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                      </svg>
                    </div>
                    <div className="mt-1 h-full w-0.5 bg-gray-200" />
                  </div>
                  <div className="flex-1 pb-4">
                    <p className="text-sm font-medium text-gray-900">Pickup Scheduled</p>
                    <p className="mt-0.5 text-xs text-gray-500">
                      {formatDate(dispatch.pickup_at)} at {formatTime(dispatch.pickup_at)}
                    </p>
                    <p className="mt-0.5 text-xs text-gray-400">
                      From {dispatch.pickup_location}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Status updates */}
            {(status_updates ?? []).map((update, idx) => {
              const isLast = idx === (status_updates ?? []).length - 1;
              const color = EVENT_COLORS[update.event_type] ?? "bg-gray-400";
              const icon = EVENT_ICONS[update.event_type] ?? "M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z";
              return (
                <div key={update.id} className={`relative ${!isLast ? "pb-8" : ""}`}>
                  <div className="flex items-start gap-4">
                    <div className="relative flex flex-col items-center">
                      <div className={`flex h-8 w-8 items-center justify-center rounded-full ${color.replace("bg-", "bg-").replace("500", "100")} ring-2 ring-white`}>
                        <svg className={`h-4 w-4 ${color.replace("bg-", "text-").replace("500", "600")}`} fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" d={icon} />
                        </svg>
                      </div>
                      {!isLast && <div className="mt-1 h-full w-0.5 bg-gray-200" />}
                    </div>
                    <div className={`flex-1 ${!isLast ? "pb-4" : ""}`}>
                      <p className="text-sm font-medium text-gray-900">
                        {EVENT_LABELS[update.event_type] ?? update.event_type}
                      </p>
                      <p className="mt-0.5 text-xs text-gray-500">{formatTime(update.timestamp)}</p>
                      {update.location && (
                        <p className="mt-0.5 text-xs text-gray-400">Location: {update.location}</p>
                      )}
                      {update.notes && (
                        <p className="mt-0.5 text-xs text-gray-400 italic">"{update.notes}"</p>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}

            {/* Delivered — final event */}
            {dispatch.delivered_at && (
              <div className="relative">
                <div className="flex items-start gap-4">
                  <div className="relative flex flex-col items-center">
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-green-100 ring-2 ring-white">
                      <svg className="h-4 w-4 text-green-600" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                      </svg>
                    </div>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-900">Delivered</p>
                    <p className="mt-0.5 text-xs text-gray-500">{formatTime(dispatch.delivered_at)}</p>
                    <p className="mt-0.5 text-xs text-gray-400">
                      Delivered to {dispatch.delivery_location}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* No status updates */}
            {(!status_updates || status_updates.length === 0) && !dispatch.delivered_at && (
              <div className="py-8 text-center text-sm text-gray-400">
                No status updates yet. Events will appear here as the shipment progresses.
              </div>
            )}
          </div>
        </div>

        {/* Back link */}
        <div className="mb-8">
          <Link to="/dispatches" className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-indigo-600">
            <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
            </svg>
            Back to Dispatches
          </Link>
        </div>
      </div>
    </div>
  );
}