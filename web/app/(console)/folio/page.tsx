"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { apiRequest } from "@/lib/api";
import type { Folio, Stay } from "@/lib/types";
import { formatCurrency, formatDateTime, formatSlot, formatTime } from "@/lib/format";
import { useRealtime } from "@/hooks/use-realtime";
import {
  Badge,
  EmptyState,
  ErrorBanner,
  LoadingBlock,
  PageHeader,
  Toast,
  secondaryButtonClass,
} from "@/components/ui";
import { CheckoutModal } from "@/components/modals/checkout-modal";

interface FolioEntry {
  stay: Stay;
  folio: Folio;
}

export default function FolioPage() {
  const [entries, setEntries] = useState<FolioEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState<{ message: string; tone: "success" | "error" } | null>(null);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [checkoutStay, setCheckoutStay] = useState<Stay | null>(null);
  const [checkoutOpen, setCheckoutOpen] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const staysResponse = await apiRequest<{ stays: Stay[] }>("/api/stays");
      const stays = staysResponse.stays ?? [];
      const folios = await Promise.all(
        stays.map(async (stay) => {
          try {
            const response = await apiRequest<{ folio: Folio }>(`/api/stays/${stay.id}/folio`);
            return { stay, folio: response.folio } satisfies FolioEntry;
          } catch {
            return null;
          }
        }),
      );
      const nextEntries = folios.filter((entry): entry is FolioEntry => entry !== null);
      setEntries(nextEntries);
      setExpanded((current) => {
        const next: Record<string, boolean> = {};
        nextEntries.forEach((entry) => {
          next[entry.stay.id] = current[entry.stay.id] ?? true;
        });
        return next;
      });
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load guest folios.");
    }
  }, []);

  useEffect(() => {
    setLoading(true);
    void loadData().finally(() => setLoading(false));
  }, [loadData]);

  const handleRealtime = useCallback(
    (event: { type: string }) => {
      if (
        event.type === "room.status_updated" ||
        event.type === "order.status_updated" ||
        event.type === "facility.booking_updated"
      ) {
        void loadData();
      }
    },
    [loadData],
  );
  useRealtime(handleRealtime);

  const totalOutstanding = useMemo(
    () => entries.reduce((sum, entry) => sum + entry.folio.outstanding_balance, 0),
    [entries],
  );

  return (
    <div className="flex flex-col gap-7">
      <PageHeader
        title="Guest Folio & Billing"
        subtitle="Consolidated accommodation, dining, and facility charges for every active stay."
        actions={
          <button type="button" className={secondaryButtonClass} onClick={() => void loadData()}>
            <span className="material-symbols-outlined text-[18px]">refresh</span>
            Refresh
          </button>
        }
      />

      {error ? <ErrorBanner message={error} /> : null}

      {!loading && entries.length > 0 ? (
        <section className="grid gap-4 sm:grid-cols-2" aria-label="Folio summary">
          <div className="rounded-lg border border-antique-brass/60 bg-surface-container-lowest p-5">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-on-surface-variant">
              Active Folios
            </p>
            <p className="mt-2 font-mono text-3xl font-bold text-oxford-blue">{entries.length}</p>
            <p className="mt-1 text-xs text-on-surface-variant">Guests currently in house</p>
          </div>
          <div className="rounded-lg border border-space-cadet bg-oxford-blue p-5 text-floral-white">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-desert-sand">
              Total Outstanding
            </p>
            <p className="mt-2 font-mono text-3xl font-bold">
              {formatCurrency(totalOutstanding, entries[0]?.folio.currency ?? "IDR")}
            </p>
            <p className="mt-1 text-xs text-desert-sand/80">Across all active guest folios</p>
          </div>
        </section>
      ) : null}

      {loading ? (
        <LoadingBlock label="Loading guest folios…" />
      ) : entries.length === 0 ? (
        <EmptyState
          icon="receipt_long"
          title="No active guest folios"
          hint="Check in a guest to start room, dining, and facility charges."
        />
      ) : (
        <section className="flex flex-col gap-5" aria-label="Active guest folios">
          {entries.map(({ stay, folio }) => {
            const isOpen = expanded[stay.id] ?? true;
            const currency = folio.currency || "IDR";
            const balance = folio.outstanding_balance;
            return (
              <article
                key={stay.id}
                className="overflow-hidden rounded-lg border border-antique-brass/60 bg-surface-container-lowest shadow-sm"
              >
                <div className="flex flex-col gap-4 border-b border-outline-variant bg-surface-container-low px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
                  <div className="flex items-start gap-4">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-sm border border-antique-brass bg-oxford-blue font-mono text-sm font-bold text-floral-white">
                      {folio.room_number}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="font-display text-xl font-bold text-oxford-blue">{folio.guest_name}</h2>
                        <Badge tone={folio.room_paid ? "success" : "warning"}>
                          {folio.room_paid ? "Room prepaid" : "Room unpaid"}
                        </Badge>
                        {balance > 0 ? (
                          <Badge tone="error">Balance Due</Badge>
                        ) : (
                          <Badge tone="success">Settled</Badge>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-on-surface-variant">
                        Room {folio.room_number} · {stay.guest_email} · {formatDateTime(stay.checked_in_at)} →{" "}
                        {formatDateTime(stay.expected_checkout_at)}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-4">
                    <div className="text-left lg:text-right">
                      <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-on-surface-variant">
                        Balance Due
                      </p>
                      <p className="font-mono text-2xl font-bold text-oxford-blue">
                        {formatCurrency(balance, currency)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setExpanded((current) => ({ ...current, [stay.id]: !isOpen }))}
                      aria-expanded={isOpen}
                      aria-label={`${isOpen ? "Collapse" : "Expand"} folio for ${folio.guest_name}`}
                      className="rounded-sm border border-outline p-2 text-on-surface-variant transition-colors hover:bg-surface-container"
                    >
                      <span className="material-symbols-outlined text-[20px]">
                        {isOpen ? "expand_less" : "expand_more"}
                      </span>
                    </button>
                  </div>
                </div>

                {isOpen ? (
                  <div className="grid gap-0 lg:grid-cols-[1fr_320px]">
                    <div className="divide-y divide-outline-variant/70 px-5">
                      <div className="py-4">
                        <h3 className="mb-3 text-[11px] font-bold uppercase tracking-[0.16em] text-on-surface-variant">
                          Accommodation
                        </h3>
                        <div className="flex flex-wrap items-center justify-between gap-3 rounded-sm border border-outline-variant bg-surface-container-lowest px-3 py-3 text-sm">
                          <div>
                            <p className="font-bold text-on-surface">
                              {folio.room.nights} night{folio.room.nights === 1 ? "" : "s"} ×{" "}
                              {formatCurrency(folio.room.rate_per_night, currency)}
                            </p>
                            <p className="text-xs text-on-surface-variant">
                              Room charge at check-in rate
                            </p>
                          </div>
                          <div className="flex flex-col items-end gap-1">
                            <span className="font-mono font-bold text-oxford-blue">
                              {formatCurrency(folio.room.total, currency)}
                            </span>
                            <Badge tone={folio.room_paid ? "success" : "warning"}>
                              {folio.room_paid
                                ? `PREPAID (${formatCurrency(folio.room.due, currency)} due)`
                                : `UNPAID (${formatCurrency(folio.room.due, currency)} due)`}
                            </Badge>
                          </div>
                        </div>
                      </div>

                      <div className="py-4">
                        <h3 className="mb-3 text-[11px] font-bold uppercase tracking-[0.16em] text-on-surface-variant">
                          Room Service Orders
                        </h3>
                        {folio.orders.length === 0 ? (
                          <p className="text-xs text-on-surface-variant">No room service charges this stay.</p>
                        ) : (
                          <ul className="flex flex-col gap-3">
                            {folio.orders.map((order) => (
                              <li
                                key={order.id}
                                className="rounded-sm border border-outline-variant bg-surface-container-lowest px-3 py-3"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div className="flex items-center gap-2">
                                    <span className="font-mono text-xs font-bold text-oxford-blue">
                                      #{order.id.slice(0, 8)}
                                    </span>
                                    <Badge tone="sand">{order.type}</Badge>
                                    <Badge tone="neutral">{order.status}</Badge>
                                  </div>
                                  <span className="font-mono text-sm font-bold text-on-surface">
                                    {formatCurrency(order.total_amount, currency)}
                                  </span>
                                </div>
                                {order.items.length > 0 ? (
                                  <ul className="mt-2 space-y-1 text-xs text-on-surface-variant">
                                    {order.items.map((item) => (
                                      <li key={item.id} className="flex justify-between gap-3">
                                        <span>
                                          <span className="font-mono font-bold text-space-cadet">
                                            {item.quantity}×
                                          </span>{" "}
                                          {item.name}
                                        </span>
                                        <span className="font-mono">
                                          {formatCurrency(item.subtotal, currency)}
                                        </span>
                                      </li>
                                    ))}
                                  </ul>
                                ) : null}
                                {order.created_at ? (
                                  <p className="mt-2 text-[11px] text-on-surface-variant">
                                    {formatDateTime(order.created_at)}
                                  </p>
                                ) : null}
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>

                      <div className="py-4">
                        <h3 className="mb-3 text-[11px] font-bold uppercase tracking-[0.16em] text-on-surface-variant">
                          Facility Fees
                        </h3>
                        {folio.facility_bookings.length === 0 ? (
                          <p className="text-xs text-on-surface-variant">No facility charges this stay.</p>
                        ) : (
                          <ul className="flex flex-col gap-2">
                            {folio.facility_bookings.map((booking) => (
                              <li
                                key={booking.id}
                                className="flex flex-wrap items-center justify-between gap-3 rounded-sm border border-outline-variant bg-surface-container-lowest px-3 py-3 text-sm"
                              >
                                <div>
                                  <p className="font-bold text-on-surface">{booking.facility_name}</p>
                                  <p className="text-xs text-on-surface-variant">
                                    {formatSlot(booking.slot_start, booking.slot_end)}
                                    {booking.checked_in_at
                                      ? ` · checked in ${formatTime(booking.checked_in_at)}`
                                      : ""}
                                  </p>
                                </div>
                                <div className="flex items-center gap-2">
                                  <Badge tone={booking.status === "USED" ? "dark" : "sand"}>
                                    {booking.status}
                                  </Badge>
                                  <span className="font-mono font-bold text-oxford-blue">
                                    {formatCurrency(booking.fee_amount, currency)}
                                  </span>
                                </div>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </div>

                    <aside className="flex flex-col gap-3 border-t border-outline-variant bg-surface-container-low px-5 py-4 lg:border-l lg:border-t-0">
                      <h3 className="text-[11px] font-bold uppercase tracking-[0.16em] text-on-surface-variant">
                        Folio Summary
                      </h3>
                      <dl className="space-y-2 text-sm">
                        <div className="flex justify-between gap-3">
                          <dt className="text-on-surface-variant">Subtotal orders</dt>
                          <dd className="font-mono text-on-surface">
                            {formatCurrency(folio.subtotal_orders, currency)}
                          </dd>
                        </div>
                        <div className="flex justify-between gap-3">
                          <dt className="text-on-surface-variant">Subtotal facilities</dt>
                          <dd className="font-mono text-on-surface">
                            {formatCurrency(folio.subtotal_facilities, currency)}
                          </dd>
                        </div>
                        <div className="flex justify-between gap-3">
                          <dt className="text-on-surface-variant">Accommodation</dt>
                          <dd className="font-mono text-on-surface">
                            {formatCurrency(folio.room.total, currency)}
                          </dd>
                        </div>
                        <div className="flex justify-between gap-3 border-t border-outline pt-2 font-bold">
                          <dt className="text-oxford-blue">Outstanding</dt>
                          <dd className="font-mono text-oxford-blue">
                            {formatCurrency(balance, currency)}
                          </dd>
                        </div>
                      </dl>
                      <button
                        type="button"
                        onClick={() => {
                          setCheckoutStay(stay);
                          setCheckoutOpen(true);
                        }}
                        className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-sm bg-primary px-4 py-2.5 text-sm font-bold text-on-primary transition-colors hover:bg-primary-dark"
                      >
                        <span className="material-symbols-outlined text-[18px]">payments</span>
                        Mark Paid / Proceed to Check-Out
                      </button>
                      <p className="text-[11px] leading-relaxed text-on-surface-variant">
                        Settles outstanding charges and checks the guest out. Any active orders must be resolved
                        first.
                      </p>
                    </aside>
                  </div>
                ) : null}
              </article>
            );
          })}
        </section>
      )}

      <CheckoutModal
        open={checkoutOpen}
        stay={checkoutStay}
        onClose={() => setCheckoutOpen(false)}
        onSuccess={(message) => {
          setToast({ message, tone: "success" });
          void loadData();
        }}
      />
      {toast ? <Toast message={toast.message} tone={toast.tone} onClose={() => setToast(null)} /> : null}
    </div>
  );
}
