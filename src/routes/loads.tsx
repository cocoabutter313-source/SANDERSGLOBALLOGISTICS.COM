import { createFileRoute } from "@tanstack/react-router";
import { getLoads } from "~/lib/data-service";
import type { Load } from "~/lib/data-service";

export const Route = createFileRoute("/loads")({
  validateSearch: (search: Record<string, unknown>) => ({
    status: (search.status as string) || "",
    search: (search.search as string) || "",
  }),
  loaderDeps: ({ search }) => ({ status: search.status, search: search.search }),
  loader: async ({ deps }) => {
    const loads = await getLoads({
      status: deps.status || undefined,
      search: deps.search || undefined,
    });
    return { loads, filterStatus: deps.status, filterSearch: deps.search };
  },
  component: LoadsPage,
});

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    dispatched: "bg-blue-100 text-blue-700",
    in_transit: "bg-amber-100 text-amber-700",
    delivered: "bg-green-100 text-green-700",
    pending: "bg-gray-100 text-gray-600",
    scheduled: "bg-purple-100 text-purple-700",
    cancelled: "bg-red-100 text-red-700",
  };
  const display = status === "in_transit" ? "In Transit" : status.charAt(0).toUpperCase() + status.slice(1);
  return (
    <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${styles[status] ?? "bg-gray-100 text-gray-600"}`}>
      {display}
    </span>
  );
}

function LoadsPage() {
  const { loads, filterStatus, filterSearch } = Route.useLoaderData();
  const navigate = Route.useNavigate();

  function formatWeight(kg: number): string {
    return `${kg.toLocaleString()} kg`;
  }

  // Summary counts
  const total = loads.length;
  const dispatched = loads.filter((l) => l.status === "dispatched").length;
  const enRoute = loads.filter((l) => l.status === "in_transit").length;
  const delivered = loads.filter((l) => l.status === "delivered").length;
  const pending = loads.filter((l) => l.status === "pending").length;

  return (
    <div className="p-4 md:p-6 lg:p-8">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Loads</h1>
          <p className="mt-1 text-sm text-gray-500">
            Manage incoming shipment orders across your network
          </p>
        </div>
        <div className="flex gap-3">
          <div className="relative">
            <svg className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              type="text"
              placeholder="Search loads..."
              defaultValue={filterSearch}
              onChange={(e) => {
                navigate({ search: (prev) => ({ ...prev, search: e.target.value }) });
              }}
              className="rounded-lg border border-gray-300 bg-white py-2 pl-10 pr-4 text-sm text-gray-900 placeholder-gray-400 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
          </div>
          <select
            value={filterStatus}
            onChange={(e) => {
              navigate({ search: (prev) => ({ ...prev, status: e.target.value }) });
            }}
            className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          >
            <option value="">All Status</option>
            <option value="pending">Pending</option>
            <option value="dispatched">Dispatched</option>
            <option value="in_transit">In Transit</option>
            <option value="delivered">Delivered</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>
      </div>

      {/* Summary chips */}
      <div className="mb-6 flex flex-wrap gap-3">
        <span className="rounded-lg bg-gray-100 px-3 py-1.5 text-xs font-medium text-gray-600">Total: {total} load{total !== 1 ? "s" : ""}</span>
        {dispatched > 0 && <span className="rounded-lg bg-blue-100 px-3 py-1.5 text-xs font-medium text-blue-700">Dispatched: {dispatched}</span>}
        {enRoute > 0 && <span className="rounded-lg bg-amber-100 px-3 py-1.5 text-xs font-medium text-amber-700">In Transit: {enRoute}</span>}
        {delivered > 0 && <span className="rounded-lg bg-green-100 px-3 py-1.5 text-xs font-medium text-green-700">Delivered: {delivered}</span>}
        {pending > 0 && <span className="rounded-lg bg-gray-100 px-3 py-1.5 text-xs font-medium text-gray-600">Pending: {pending}</span>}
      </div>

      {/* Loads table */}
      <div className="rounded-xl bg-white shadow-sm ring-1 ring-gray-200">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-gray-100 text-xs font-medium uppercase tracking-wider text-gray-500">
              <th className="px-6 py-3">Load ID</th>
              <th className="px-6 py-3">Shipper</th>
              <th className="px-6 py-3">Origin</th>
              <th className="px-6 py-3">Destination</th>
              <th className="px-6 py-3">Weight</th>
              <th className="px-6 py-3">Status</th>
            </tr>
          </thead>
          <tbody>
            {loads.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-6 py-12 text-center text-sm text-gray-400">
                  No loads found matching your filters.
                </td>
              </tr>
            ) : (
              loads.map((load) => (
                <tr key={load.id} className="border-b border-gray-50 last:border-0 hover:bg-gray-50">
                  <td className="px-6 py-3.5 font-medium text-indigo-600">{load.id}</td>
                  <td className="px-6 py-3.5 text-gray-700">{load.shipper}</td>
                  <td className="px-6 py-3.5 text-gray-700">{load.pickup_location}</td>
                  <td className="px-6 py-3.5 text-gray-700">{load.delivery_location}</td>
                  <td className="px-6 py-3.5 text-gray-700">{formatWeight(load.weight)}</td>
                  <td className="px-6 py-3.5"><StatusBadge status={load.status} /></td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}