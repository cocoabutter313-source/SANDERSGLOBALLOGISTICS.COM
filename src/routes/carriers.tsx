import { createFileRoute } from "@tanstack/react-router";
import { getCarriers } from "~/lib/data-service";
import type { Carrier } from "~/lib/data-service";

export const Route = createFileRoute("/carriers")({
  loader: async () => {
    const carriers = await getCarriers();
    return { carriers };
  },
  component: CarriersPage,
});

function CarrierInitials(name: string): string {
  return name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function CarriersPage() {
  const { carriers } = Route.useLoaderData();

  const available = carriers.filter((c) => c.status === "active").length;
  const totalCapacity = carriers
    .filter((c) => c.status === "active")
    .reduce((sum, c) => sum + c.capacity_kg, 0);

  return (
    <div className="p-4 md:p-6 lg:p-8">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900">Carriers</h1>
        <p className="mt-1 text-sm text-gray-500">
          Available carriers and their capacity across your network
        </p>
      </div>

      {/* Availability summary */}
      <div className="mb-6 flex flex-wrap gap-3">
        <span className="rounded-lg bg-green-100 px-3 py-1.5 text-xs font-medium text-green-700">
          Available: {available}
        </span>
        <span className="rounded-lg bg-gray-100 px-3 py-1.5 text-xs font-medium text-gray-600">
          Total: {carriers.length} carrier{carriers.length !== 1 ? "s" : ""}
        </span>
        <span className="rounded-lg bg-gray-100 px-3 py-1.5 text-xs font-medium text-gray-600">
          Total capacity: {(totalCapacity / 1000).toFixed(0)}k kg
        </span>
      </div>

      {/* Carrier cards */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {carriers.map((carrier) => (
          <div key={carrier.id} className="rounded-xl bg-white p-5 shadow-sm ring-1 ring-gray-200 transition-all duration-200 hover:shadow-md">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-100 text-sm font-bold text-indigo-700">
                  {CarrierInitials(carrier.name)}
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-gray-900">{carrier.name}</h3>
                  <p className="text-xs text-gray-500">{carrier.service_areas.slice(0, 3).join(", ")}{carrier.service_areas.length > 3 ? "…" : ""}</p>
                </div>
              </div>
              <span className={`status-dot ${carrier.status === "active" ? "status-dot--active" : "status-dot--error"}`} />
            </div>
            <div className="mt-4 flex items-center justify-between border-t border-gray-100 pt-3 text-xs">
              <div>
                <span className="text-gray-400">Capacity</span>
                <p className="mt-0.5 font-medium text-gray-700">{(carrier.capacity_kg / 1000).toFixed(0)}k kg</p>
              </div>
              <div className="text-right">
                <span className="text-gray-400">Rating</span>
                <p className="mt-0.5 font-medium text-gray-700">{carrier.rating.toFixed(1)} / 5.0</p>
              </div>
            </div>
            <div className="mt-3">
              <button
                className="w-full rounded-lg bg-indigo-600 py-2 text-center text-xs font-medium text-white transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-40"
                disabled={carrier.status !== "active"}
              >
                {carrier.status === "active" ? "Assign Load" : "Unavailable"}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}