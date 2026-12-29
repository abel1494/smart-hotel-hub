"use client";

import { useCallback, useEffect, useState } from "react";
import { ApiError, apiRequest } from "@/lib/api";
import { formatCurrency, formatDateTime, formatSlot } from "@/lib/format";
import type { Folio, Stay } from "@/lib/types";
import {
  ErrorBanner,
  LoadingBlock,
  Modal,
  primaryButtonClass,
  secondaryButtonClass,
} from "@/components/ui";

const PAYMENT_METHODS = ["CASH", "QRIS", "CARD"];

interface ActiveOrderConflict {
  id: string;
  type: string;
  status: string;
  total_amount: number;
}

export function CheckoutModal({
  open,
  stay,
  onClose,
  onSuccess,
}: {
  open: boolean;
  stay: Stay | null;
  onClose: () => void;
  onSuccess: (message: string) => void;
}) {
  const [folio, setFolio] = useState<Folio | null>(null);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [method, setMethod] = useState("CASH");
  const [conflicts, setConflicts] = useState<ActiveOrderConflict[]>([]);

  useEffect(() => {
    if (!open || !stay) return;
    let cancelled = false;
    setLoading(true);
    setError("");
    setConflicts([]);
    setMethod("CASH");
    setFolio(null);
    apiRequest<{ folio: Folio }>(`/api/stays/${stay.id}/folio`)
      .then((response) => {
        if (!cancelled) setFolio(response.folio);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Unable to load folio.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, stay]);

  const submit = useCallback(
    async (force: boolean) => {
      if (!stay) return;
      setSubmitting(true);
      setError("");
      try {
        await apiRequest(`/api/stays/${stay.id}/check-out`, {
          method: "POST",
          body: {
            force,
            payment_method: method,
          },
        });
        onSuccess(`Room ${stay.room_number} checked out. Room marked for cleaning.`);
        onClose();
      } catch (err) {
        if (err instanceof ApiError && err.status === 409 && Array.isArray(err.data.active_orders) && !force) {
          setConflicts(err.data.active_orders as ActiveOrderConflict[]);
          setError("This stay has active orders. Choose force check-out to cancel them and proceed.");
          return;
        }
        if (err instanceof ApiError && err.status === 402) {
          setError("Outstanding folio balance remains. Select a payment method and try again.");
          return;
        }
        setError(err instanceof Error ? err.message : "Check-out failed.");
      } finally {
        setSubmitting(false);
      }
    },
    [stay, method, onSuccess, onClose],
  );

  const due = folio?.outstanding_balance ?? 0;
  const currency = folio?.currency ?? "IDR";

  return (
    <Modal
      open={open}
      onClose={onClose}
      eyebrow="Departure"
      title={stay ? `Check-Out · Room ${stay.room_number}` : "Guest Check-Out"}
      footer={
        <>
          <button type="button" className={secondaryButtonClass} onClick={onClose} disabled={submitting}>
            Cancel
          </button>
          <button
            type="button"
            className={primaryButtonClass}
            onClick={() => submit(conflicts.length > 0)}
            disabled={submitting || loading || !stay}
          >
            {submitting
              ? "Processing…"
              : conflicts.length > 0
                ? "Force Check-Out & Cancel Orders"
                : "Confirm Check-Out"}
          </button>
        </>
      }
    >
      {loading ? (
        <LoadingBlock label="Loading guest folio…" />
      ) : stay ? (
        <div className="flex flex-col gap-4">
          <ErrorBanner message={error} />
          <div className="rounded-sm border border-outline-variant bg-surface-container-low p-4 text-sm">
            <p className="font-bold text-on-surface">{stay.guest_name}</p>
            <p className="text-xs text-on-surface-variant">{stay.guest_email}</p>
            <p className="mt-2 text-xs text-on-surface-variant">
              Stayed until {formatDateTime(stay.expected_checkout_at)}
            </p>
          </div>

          {folio ? (
            <div className="rounded-sm border border-outline-variant">
              <div className="flex items-center justify-between gap-3 border-b border-outline-variant bg-surface-container px-4 py-2.5">
                <span className="text-xs font-bold uppercase tracking-wider">Outstanding Balance</span>
                <span className="font-mono text-base font-bold text-oxford-blue">
                  {formatCurrency(due, currency)}
                </span>
              </div>
              <div className="divide-y divide-outline-variant/60 px-4 text-xs">
                <div className="flex justify-between gap-4 py-2">
                  <span className="text-on-surface-variant">Accommodation</span>
                  <span className="font-mono">
                    {formatCurrency(folio.room.total, currency)} · {folio.room.status}
                  </span>
                </div>
                <div className="flex justify-between gap-4 py-2">
                  <span className="text-on-surface-variant">Room service orders</span>
                  <span className="font-mono">{formatCurrency(folio.subtotal_orders, currency)}</span>
                </div>
                <div className="flex justify-between gap-4 py-2">
                  <span className="text-on-surface-variant">Facility bookings</span>
                  <span className="font-mono">{formatCurrency(folio.subtotal_facilities, currency)}</span>
                </div>
                {folio.facility_bookings.length > 0 ? (
                  <div className="space-y-1 py-2 text-[11px] text-on-surface-variant">
                    {folio.facility_bookings.map((booking) => (
                      <p key={booking.id}>
                        {booking.facility_name} · {formatSlot(booking.slot_start, booking.slot_end)}
                      </p>
                    ))}
                  </div>
                ) : null}
              </div>
            </div>
          ) : null}

          {conflicts.length > 0 ? (
            <div className="rounded-sm border border-warning/40 bg-warning-container p-3 text-xs text-on-warning-container">
              <p className="font-bold uppercase tracking-wide">Active orders will be cancelled</p>
              <ul className="mt-1 list-disc pl-4">
                {conflicts.map((order) => (
                  <li key={order.id}>
                    {order.type.toUpperCase()} · {order.status} · {formatCurrency(order.total_amount, currency)}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {due > 0 ? (
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-1 text-xs font-bold uppercase tracking-wider text-on-surface-variant">
                Payment Method
              </legend>
              <div className="grid grid-cols-3 gap-2">
                {PAYMENT_METHODS.map((option) => (
                  <label
                    key={option}
                    className={`flex cursor-pointer items-center justify-center rounded-sm border px-2 py-2 text-xs font-bold ${
                      method === option
                        ? "border-primary bg-primary text-on-primary"
                        : "border-outline bg-surface-container-lowest text-on-surface"
                    }`}
                  >
                    <input
                      type="radio"
                      name="checkout-payment"
                      value={option}
                      checked={method === option}
                      onChange={() => setMethod(option)}
                      className="sr-only"
                    />
                    {option}
                  </label>
                ))}
              </div>
            </fieldset>
          ) : (
            <p className="flex items-start gap-2 text-xs text-on-surface-variant">
              <span className="material-symbols-outlined text-[16px]">info</span>
              No outstanding balance. Confirming will check out the guest and mark the room for cleaning.
            </p>
          )}
        </div>
      ) : null}
    </Modal>
  );
}
