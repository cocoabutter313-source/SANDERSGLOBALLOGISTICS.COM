import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { submitOrder } from "~/lib/data-service";
import type { OrderResult } from "~/lib/data-service";

export const Route = createFileRoute("/order-intake")({
  component: OrderIntakePage,
});

// ── Form state ────────────────────────────────────────────────────────────

interface FormData {
  shipper: string;
  pickup_location: string;
  delivery_location: string;
  weight: string;
  volume: string;
  required_by: string;
}

const emptyForm = (): FormData => ({
  shipper: "",
  pickup_location: "",
  delivery_location: "",
  weight: "",
  volume: "",
  required_by: "",
});

type SubmitState =
  | { status: "idle" }
  | { status: "submitting" }
  | { status: "success"; result: OrderResult }
  | { status: "error"; message: string };

// ── Component ─────────────────────────────────────────────────────────────

function OrderIntakePage() {
  const [form, setForm] = useState<FormData>(emptyForm);
  const [state, setState] = useState<SubmitState>({ status: "idle" });

  function updateField(field: keyof FormData, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.shipper.trim() || !form.pickup_location.trim() || !form.delivery_location.trim()) {
      setState({ status: "error", message: "Shipper, pickup location, and delivery location are required." });
      return;
    }

    setState({ status: "submitting" });

    const result = await submitOrder({
      shipper: form.shipper.trim(),
      pickup_location: form.pickup_location.trim(),
      delivery_location: form.delivery_location.trim(),
      weight: form.weight ? Number(form.weight) : undefined,
      volume: form.volume ? Number(form.volume) : undefined,
      required_by: form.required_by || undefined,
    });

    if ("error" in result) {
      setState({ status: "error", message: result.error });
    } else {
      setState({ status: "success", result: result as OrderResult });
    }
  }

  function resetForm() {
    setForm(emptyForm());
    setState({ status: "idle" });
  }

  // ── Success view ──────────────────────────────────────────────────────
  if (state.status === "success") {
    const { result } = state;
    return (
      <div className="p-4 md:p-6 lg:p-8">
        <div className="mx-auto max-w-3xl">
          {/* Success banner */}
          <div className="mb-6 rounded-xl border border-green-200 bg-green-50 p-6">
            <div className="flex items-start gap-4">
              <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-green-100">
                <svg className="h-5 w-5 text-green-600" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <div>
                <h2 className="text-lg font-semibold text-green-800">Order Submitted Successfully</h2>
                <p className="mt-1 text-sm text-green-700">
                  Load <span className="font-mono font-bold">{result.id}</span> has been created and is pending dispatch.
                </p>
              </div>
            </div>
          </div>

          {/* Order summary card */}
          <div className="mb-6 rounded-xl bg-white shadow-sm ring-1 ring-gray-200">
            <div className="border-b border-gray-200 px-6 py-4">
              <h3 className="text-base font-semibold text-gray-900">Order Summary</h3>
            </div>
            <div className="divide-y divide-gray-100 px-6 py-4 text-sm">
              <div className="flex justify-between py-2">
                <span className="text-gray-500">Load ID</span>
                <span className="font-mono font-medium text-gray-900">{result.id}</span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-gray-500">Shipper</span>
                <span className="font-medium text-gray-900">{result.shipper}</span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-gray-500">Pickup</span>
                <span className="font-medium text-gray-900">{result.pickup_location}</span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-gray-500">Delivery</span>
                <span className="font-medium text-gray-900">{result.delivery_location}</span>
              </div>
              {result.weight > 0 && (
                <div className="flex justify-between py-2">
                  <span className="text-gray-500">Weight</span>
                  <span className="font-medium text-gray-900">{result.weight.toLocaleString()} kg</span>
                </div>
              )}
              {result.volume > 0 && (
                <div className="flex justify-between py-2">
                  <span className="text-gray-500">Volume</span>
                  <span className="font-medium text-gray-900">{result.volume} m³</span>
                </div>
              )}
              {result.required_by && (
                <div className="flex justify-between py-2">
                  <span className="text-gray-500">Required By</span>
                  <span className="font-medium text-gray-900">{new Date(result.required_by).toLocaleDateString()}</span>
                </div>
              )}
              <div className="flex justify-between py-2">
                <span className="text-gray-500">Status</span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-medium text-gray-600">
                  <span className="status-dot status-dot--pending" />
                  Pending
                </span>
              </div>
            </div>
          </div>

          {/* Carrier matches */}
          {result.matches && result.matches.length > 0 && (
            <div className="mb-6 rounded-xl bg-white shadow-sm ring-1 ring-gray-200">
              <div className="border-b border-gray-200 px-6 py-4">
                <h3 className="text-base font-semibold text-gray-900">
                  Recommended Carriers ({result.matches.length})
                </h3>
                <p className="mt-0.5 text-xs text-gray-500">
                  Scored and ranked by service area, capacity, and availability
                </p>
              </div>
              <div className="divide-y divide-gray-100">
                {result.matches.map((carrier, idx) => (
                  <div key={carrier.id} className="px-6 py-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-700">
                          {idx + 1}
                        </span>
                        <div>
                          <span className="font-medium text-gray-900">{carrier.name}</span>
                          <span className="ml-2 text-xs text-gray-400">{carrier.contact}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="h-2 w-24 overflow-hidden rounded-full bg-gray-200">
                          <div
                            className={`h-full rounded-full transition-all ${
                              carrier.score >= 80 ? "bg-green-500" : carrier.score >= 60 ? "bg-amber-500" : "bg-gray-400"
                            }`}
                            style={{ width: `${carrier.score}%` }}
                          />
                        </div>
                        <span className="min-w-[3rem] text-right text-sm font-semibold text-gray-700">
                          {carrier.score}/100
                        </span>
                      </div>
                    </div>
                    <div className="ml-10 mt-1.5 flex flex-wrap gap-1.5">
                      {carrier.reasons.slice(0, 3).map((reason, i) => (
                        <span key={i} className="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-600">
                          {reason}
                        </span>
                      ))}
                      <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-xs text-indigo-600">
                        {carrier.service_areas.length} service areas
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="flex flex-wrap gap-3">
            <button
              onClick={resetForm}
              className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white shadow-sm hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
            >
              Submit Another Order
            </button>
            <Link
              to="/loads"
              className="rounded-lg border border-gray-300 bg-white px-5 py-2.5 text-sm font-medium text-gray-700 shadow-sm hover:bg-gray-50"
            >
              View All Loads
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // ── Form view ─────────────────────────────────────────────────────────
  return (
    <div className="p-4 md:p-6 lg:p-8">
      <div className="mx-auto max-w-2xl">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-gray-900">Order Intake</h1>
          <p className="mt-1 text-sm text-gray-500">
            Submit a new shipment order. The system will automatically find the best available carriers.
          </p>
        </div>

        {/* Form card */}
        <form onSubmit={handleSubmit} className="rounded-xl bg-white shadow-sm ring-1 ring-gray-200">
          <div className="border-b border-gray-200 px-6 py-4">
            <h2 className="text-base font-semibold text-gray-900">Shipment Details</h2>
          </div>

          <div className="space-y-5 px-6 py-5">
            {/* Shipper */}
            <div>
              <label htmlFor="shipper" className="block text-sm font-medium text-gray-700">
                Shipper Name <span className="text-red-500">*</span>
              </label>
              <input
                id="shipper"
                type="text"
                required
                placeholder="e.g. Acme Corp"
                value={form.shipper}
                onChange={(e) => updateField("shipper", e.target.value)}
                className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder-gray-400 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
            </div>

            {/* Pickup & Delivery side by side */}
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div>
                <label htmlFor="pickup_location" className="block text-sm font-medium text-gray-700">
                  Pickup Location <span className="text-red-500">*</span>
                </label>
                <input
                  id="pickup_location"
                  type="text"
                  required
                  placeholder="e.g. Chicago, IL"
                  value={form.pickup_location}
                  onChange={(e) => updateField("pickup_location", e.target.value)}
                  className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder-gray-400 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label htmlFor="delivery_location" className="block text-sm font-medium text-gray-700">
                  Delivery Location <span className="text-red-500">*</span>
                </label>
                <input
                  id="delivery_location"
                  type="text"
                  required
                  placeholder="e.g. Detroit, MI"
                  value={form.delivery_location}
                  onChange={(e) => updateField("delivery_location", e.target.value)}
                  className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder-gray-400 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>
            </div>

            {/* Weight & Volume side by side */}
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div>
                <label htmlFor="weight" className="block text-sm font-medium text-gray-700">
                  Weight (kg)
                </label>
                <input
                  id="weight"
                  type="number"
                  min="0"
                  step="100"
                  placeholder="e.g. 10000"
                  value={form.weight}
                  onChange={(e) => updateField("weight", e.target.value)}
                  className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder-gray-400 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label htmlFor="volume" className="block text-sm font-medium text-gray-700">
                  Volume (m³)
                </label>
                <input
                  id="volume"
                  type="number"
                  min="0"
                  step="1"
                  placeholder="e.g. 40"
                  value={form.volume}
                  onChange={(e) => updateField("volume", e.target.value)}
                  className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder-gray-400 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>
            </div>

            {/* Required by date */}
            <div>
              <label htmlFor="required_by" className="block text-sm font-medium text-gray-700">
                Required By
              </label>
              <input
                id="required_by"
                type="date"
                value={form.required_by}
                onChange={(e) => updateField("required_by", e.target.value)}
                className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
              <p className="mt-1 text-xs text-gray-400">Optional — set a delivery deadline</p>
            </div>
          </div>

          {/* Error banner */}
          {state.status === "error" && (
            <div className="mx-6 mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
              <span className="font-medium">Error:</span> {state.message}
            </div>
          )}

          {/* Actions */}
          <div className="flex items-center justify-between border-t border-gray-200 px-6 py-4">
            <p className="text-xs text-gray-400">
              <span className="text-red-500">*</span> Required fields
            </p>
            <button
              type="submit"
              disabled={state.status === "submitting"}
              className="flex items-center gap-2 rounded-lg bg-indigo-600 px-6 py-2.5 text-sm font-medium text-white shadow-sm hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {state.status === "submitting" ? (
                <>
                  <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                  Submitting...
                </>
              ) : (
                "Submit Order"
              )}
            </button>
          </div>
        </form>

        {/* Info block */}
        <div className="mt-6 rounded-lg bg-indigo-50 px-5 py-4 text-sm text-indigo-800">
          <div className="flex items-start gap-3">
            <svg className="mt-0.5 h-4 w-4 flex-shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <p>
              After submission, the SGL Dispatch AI engine will automatically match your load with the best available carriers
              based on service area coverage, capacity fit, and current availability.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}