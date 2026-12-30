"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useGuestAuth } from "@/components/guest-auth-provider";
import { ApiError, apiRequest } from "@/lib/api";
import type { Folio } from "@/lib/guest-types";
import { formatCurrency, formatSlot } from "@/lib/format";
import { Badge, ErrorBanner, LoadingBlock } from "@/components/ui";

export default function GuestFolioPage() {
  const { session, loading, logout } = useGuestAuth();
  const router = useRouter();
  const [folio, setFolio] = useState<Folio | null>(null);
  const [fetching, setFetching] = useState(true);
  const [error, setError] = useState("");

  const loadFolio = useCallback(async () => {
    if (!session) return;
    try {
      const res = await apiRequest<{ folio: Folio }>("/api/guest/folio", { token: session.token });
      setFolio(res.folio);
      setError("");
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        logout();
        router.replace("/guest/login");
        return;
      }
      setError(err instanceof Error ? err.message : "Unable to load folio.");
    } finally {
      setFetching(false);
    }
  }, [session, logout, router]);

  useEffect(() => {
    if (!loading && !session) router.replace("/guest/login");
  }, [loading, session, router]);

  useEffect(() => {
    if (session) void loadFolio();
  }, [session, loadFolio]);

  if (loading) return <LoadingBlock label="Loading folio…" />;
  if (!session) return <LoadingBlock label="Redirecting…" />;

  const currency = folio?.currency ?? "IDR";

  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-display text-2xl font-bold text-oxford-blue">Express Folio</h1>

      {error ? <ErrorBanner message={error} /> : null}

      {fetching ? (
        <LoadingBlock label="Loading bill summary…" />
      ) : !folio ? (
        <div className="rounded-sm border border-dashed border-outline p-6 text-center text-xs text-on-surface-variant">
          Folio data unavailable.
        </div>
      ) : (
        <div className="flex flex-col gap-5">
          <div className="rounded-lg border border-antique-brass bg-oxford-blue p-5 text-floral-white shadow-sm flex items-center justify-between gap-3">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-desert-sand">Balance Due at Check-Out</p>
              <p className="font-display text-3xl font-bold mt-1">
                {formatCurrency(folio.outstanding_balance, currency)}
              </p>
            </div>
            <Badge tone={folio.outstanding_balance > 0 ? "error" : "success"}>
              {folio.outstanding_balance > 0 ? "Unpaid" : "Settled"}
            </Badge>
          </div>

          <div className="rounded-lg border border-outline-variant bg-surface-container-lowest p-4 shadow-sm flex flex-col gap-3">
            <h2 className="font-display text-base font-bold text-oxford-blue">Room Rate</h2>
            <div className="flex items-start justify-between gap-3 text-xs">
              <div>
                <p className="font-bold text-on-surface">
                  {folio.room.nights} night{folio.room.nights === 1 ? "" : "s"} ×{" "}
                  {formatCurrency(folio.room.rate_per_night, currency)}
                </p>
                <p className="text-on-surface-variant">Room {folio.room_number}</p>
              </div>
              <div className="text-right flex flex-col items-end gap-1.5">
                <span className="font-bold text-oxford-blue">{formatCurrency(folio.room.total, currency)}</span>
                <Badge tone={folio.room_paid ? "success" : "warning"}>
                  {folio.room_paid ? "PREPAID" : "UNPAID"} ({formatCurrency(folio.room_paid ? 0 : folio.room.due, currency)} due)
                </Badge>
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-outline-variant bg-surface-container-lowest p-4 shadow-sm flex flex-col gap-3">
            <h2 className="font-display text-base font-bold text-oxford-blue">Room Service</h2>
            {folio.orders.length === 0 ? (
              <p className="text-xs text-on-surface-variant">No room service charges.</p>
            ) : (
              <ul className="divide-y divide-outline-variant/60 text-xs">
                {folio.orders.map((order) => (
                  <li key={order.id} className="py-2.5 flex justify-between items-start gap-2">
                    <div>
                      <p className="font-bold text-on-surface">
                        {order.type.toUpperCase()} · #{order.id.slice(0, 8)}
                      </p>
                      <p className="text-on-surface-variant">
                        {order.items.map((item) => `${item.quantity}× ${item.name}`).join(", ")}
                      </p>
                    </div>
                    <span className="font-bold shrink-0">{formatCurrency(order.total_amount, currency)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-lg border border-outline-variant bg-surface-container-lowest p-4 shadow-sm flex flex-col gap-3">
            <h2 className="font-display text-base font-bold text-oxford-blue">Facilities</h2>
            {folio.facility_bookings.length === 0 ? (
              <p className="text-xs text-on-surface-variant">No facility fees.</p>
            ) : (
              <ul className="divide-y divide-outline-variant/60 text-xs">
                {folio.facility_bookings.map((booking) => (
                  <li key={booking.id} className="py-2.5 flex justify-between items-start gap-2">
                    <div>
                      <p className="font-bold text-on-surface">{booking.facility_name}</p>
                      <p className="text-xs text-on-surface-variant">{formatSlot(booking.slot_start, booking.slot_end)}</p>
                    </div>
                    <span className="font-bold shrink-0">{formatCurrency(booking.fee_amount, currency)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-lg border border-outline-variant bg-surface-container-low p-4 text-xs flex flex-col gap-2">
            <div className="flex justify-between">
              <span className="text-on-surface-variant">Room Service Subtotal</span>
              <span className="font-bold">{formatCurrency(folio.subtotal_orders, currency)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-on-surface-variant">Facilities Subtotal</span>
              <span className="font-bold">{formatCurrency(folio.subtotal_facilities, currency)}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
