"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useGuestAuth } from "@/components/guest-auth-provider";
import { ApiError, apiRequest } from "@/lib/api";
import type { Order } from "@/lib/guest-types";
import { formatCurrency, formatDateTime } from "@/lib/format";
import { useRealtime } from "@/hooks/use-realtime";
import { Badge, ErrorBanner, LoadingBlock, Modal, Toast, secondaryButtonClass } from "@/components/ui";

const TRACKER_STEPS = [
  { status: "PENDING", label: "Placed" },
  { status: "COOKING", label: "Cooking" },
  { status: "READY", label: "Ready" },
  { status: "ON_THE_WAY", label: "On the way" },
  { status: "DELIVERED", label: "Delivered" },
];

const CANCELABLE_STATUSES = new Set(["PENDING", "PLACED"]);
const CANCELLATION_LOCKED_STATUSES = new Set(["COOKING", "READY", "ON_THE_WAY"]);

function OrderTracker({ status }: { status: string }) {
  const normalizedStatus = status === "PLACED" ? "PENDING" : status;
  const currentIndex = Math.max(0, TRACKER_STEPS.findIndex((step) => step.status === normalizedStatus));
  return (
    <ol className="grid grid-cols-5 gap-1" aria-label={`Order status: ${normalizedStatus}`}>
      {TRACKER_STEPS.map((step, index) => {
        const done = index <= currentIndex;
        const current = index === currentIndex;
        return (
          <li key={step.status} className="flex flex-col items-center gap-1.5 text-center">
            <span
              className={`h-2.5 w-full rounded-full ${done ? "bg-antique-brass" : "bg-surface-variant"}`}
              aria-hidden="true"
            />
            <span
              className={`text-[9px] leading-tight uppercase tracking-wide ${
                current ? "font-bold text-oxford-blue" : done ? "text-on-surface-variant" : "text-on-surface-variant/50"
              }`}
            >
              {step.label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export default function GuestHomePage() {
  const { session, me, loading, logout, refreshMe } = useGuestAuth();
  const router = useRouter();
  const [orders, setOrders] = useState<Order[]>([]);
  const [fetching, setFetching] = useState(true);
  const [error, setError] = useState("");
  const [now, setNow] = useState(() => Date.now());
  const [cancelTarget, setCancelTarget] = useState<Order | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState("");
  const [toast, setToast] = useState<{ message: string; tone: "success" | "error" } | null>(null);

  const handleUnauthorized = useCallback(() => {
    logout();
    router.replace("/guest/login");
  }, [logout, router]);

  const loadOrders = useCallback(async () => {
    if (!session) return;
    try {
      const res = await apiRequest<{ orders: Order[] }>("/api/guest/orders", { token: session.token });
      setOrders(res.orders ?? []);
      setError("");
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        handleUnauthorized();
        return;
      }
      setError(err instanceof Error ? err.message : "Unable to load active orders.");
    } finally {
      setFetching(false);
    }
  }, [session, handleUnauthorized]);

  async function cancelOrder() {
    if (!cancelTarget || !session) return;
    setCancelling(true);
    setCancelError("");
    try {
      await apiRequest(`/api/orders/${cancelTarget.id}/status`, {
        method: "PATCH",
        body: { status: "CANCELLED" },
        token: session.token,
      });
      setCancelTarget(null);
      setToast({ message: "Order cancelled.", tone: "success" });
      await loadOrders();
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        handleUnauthorized();
        return;
      }
      if (err instanceof ApiError && err.status === 409) {
        setCancelError("Pesanan sudah masuk proses masak dan tidak dapat dibatalkan.");
        await loadOrders();
        return;
      }
      if (err instanceof ApiError && err.status === 403) {
        setCancelError("Pesanan ini tidak dapat dibatalkan.");
        await loadOrders();
        return;
      }
      setCancelError(err instanceof Error ? err.message : "Gagal membatalkan pesanan.");
      await loadOrders();
    } finally {
      setCancelling(false);
    }
  }

  useEffect(() => {
    if (!loading && !session) {
      router.replace("/guest/login");
    }
  }, [loading, session, router]);

  useEffect(() => {
    if (!cancelTarget) return;
    const fresh = orders.find((order) => order.id === cancelTarget.id);
    if (!fresh || !CANCELABLE_STATUSES.has(fresh.status)) {
      setCancelTarget(null);
    }
  }, [orders, cancelTarget]);

  useEffect(() => {
    if (session) void loadOrders();
  }, [session, loadOrders]);

  useEffect(() => {
    if (session && !me) void refreshMe();
  }, [session, me, refreshMe]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  const handleRealtime = useCallback(
    (event: { type: string }) => {
      if (event.type === "order.status_updated" || event.type === "order.created") {
        void loadOrders();
      }
    },
    [loadOrders],
  );
  useRealtime(handleRealtime, !!session, session?.token, () => {
    void refreshMe();
  });

  if (loading) {
    return <LoadingBlock label="Loading guest portal…" />;
  }
  if (!session) {
    return <LoadingBlock label="Redirecting…" />;
  }
  if (!me) {
    return (
      <div className="flex flex-col gap-4">
        <ErrorBanner message={error || "Unable to load your guest profile."} />
        <button type="button" className={secondaryButtonClass} onClick={() => void refreshMe()}>
          Retry
        </button>
      </div>
    );
  }

  const checkoutAt = Date.parse(me.expected_checkout_at);
  const isOrderWindowClosed = !Number.isNaN(checkoutAt) && now >= checkoutAt - 60 * 60 * 1000;
  const visibleOrders = orders.filter((order) => order.status !== "CANCELLED");

  return (
    <div className="flex flex-col gap-6">
      {error ? <ErrorBanner message={error} /> : null}

      {isOrderWindowClosed ? (
        <div className="rounded-sm border border-warning/40 bg-warning-container p-3 text-xs text-on-warning-container">
          <p className="font-bold uppercase tracking-wider">Check-Out Approaching</p>
          <p className="mt-0.5">
            Check-out is at {formatDateTime(me.expected_checkout_at)}. New room service orders are closed within 1 hour of check-out.
          </p>
        </div>
      ) : null}

      <div className="rounded-lg border border-antique-brass/60 bg-oxford-blue p-5 text-floral-white shadow-sm">
        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-desert-sand">Welcome</p>
        <h1 className="font-display text-2xl font-bold mt-1">{me.guest_name}</h1>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-floral-white/80">
          <span>Room {me.room_number}</span>
          <span>Check-out {formatDateTime(me.expected_checkout_at)}</span>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <Link
          href="/guest/menu"
          className="flex flex-col items-center justify-center gap-2 rounded-lg border border-outline-variant bg-surface-container-lowest p-4 text-center shadow-sm transition-colors hover:bg-surface-container-low"
        >
          <span className="material-symbols-outlined text-[28px] text-space-cadet">room_service</span>
          <span className="text-xs font-bold text-on-surface">Room Service</span>
        </Link>
        <Link
          href="/guest/facilities"
          className="flex flex-col items-center justify-center gap-2 rounded-lg border border-outline-variant bg-surface-container-lowest p-4 text-center shadow-sm transition-colors hover:bg-surface-container-low"
        >
          <span className="material-symbols-outlined text-[28px] text-space-cadet">spa</span>
          <span className="text-xs font-bold text-on-surface">Facilities &amp; QR Pass</span>
        </Link>
        <Link
          href="/guest/folio"
          className="flex flex-col items-center justify-center gap-2 rounded-lg border border-outline-variant bg-surface-container-lowest p-4 text-center shadow-sm transition-colors hover:bg-surface-container-low"
        >
          <span className="material-symbols-outlined text-[28px] text-space-cadet">receipt_long</span>
          <span className="text-xs font-bold text-on-surface">Express Folio</span>
        </Link>
      </div>

      <div className="flex flex-col gap-3">
        <h2 className="font-display text-lg font-bold text-oxford-blue">Active Orders</h2>
        {cancelError && !cancelTarget ? <ErrorBanner message={cancelError} /> : null}
        {fetching ? (
          <LoadingBlock label="Loading orders…" />
        ) : visibleOrders.length === 0 ? (
          <div className="rounded-sm border border-dashed border-outline p-6 text-center text-xs text-on-surface-variant">
            No active room service orders.
          </div>
        ) : (
          visibleOrders.map((order) => {
            const canCancel = CANCELABLE_STATUSES.has(order.status);
            const cancelLocked = CANCELLATION_LOCKED_STATUSES.has(order.status);
            return (
              <article
                key={order.id}
                className="rounded-lg border border-outline-variant bg-surface-container-lowest p-4 shadow-sm flex flex-col gap-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-oxford-blue">Order #{order.id.slice(0, 8)}</span>
                  <Badge tone={order.status === "DELIVERED" ? "success" : "sand"}>
                    {order.status.replace(/_/g, " ")}
                  </Badge>
                </div>

                <OrderTracker status={order.status} />

                <ul className="text-xs text-on-surface divide-y divide-outline-variant/60">
                  {order.items.map((item) => (
                    <li key={item.id} className="py-1.5 flex justify-between gap-3">
                      <span>
                        {item.quantity}× {item.name}
                      </span>
                      <span>{formatCurrency(item.subtotal)}</span>
                    </li>
                  ))}
                </ul>

                {order.note ? <p className="text-[11px] text-on-surface-variant">Note: {order.note}</p> : null}

                <div className="flex items-center justify-between border-t border-outline-variant/60 pt-2 text-xs">
                  <span className="text-on-surface-variant">Total</span>
                  <span className="font-bold text-oxford-blue">{formatCurrency(order.total_amount)}</span>
                </div>

                {canCancel ? (
                  <button
                    type="button"
                    onClick={() => {
                      setCancelError("");
                      setCancelTarget(order);
                    }}
                    className="inline-flex w-full items-center justify-center rounded-sm border border-error/40 bg-error-container/40 px-3 py-2 text-xs font-bold text-error transition-colors hover:bg-error-container"
                  >
                    Cancel Order
                  </button>
                ) : cancelLocked ? (
                  <div className="flex flex-col gap-1.5">
                    <button
                      type="button"
                      disabled
                      className="inline-flex w-full cursor-not-allowed items-center justify-center rounded-sm border border-outline-variant bg-surface-container-low px-3 py-2 text-xs font-bold text-on-surface-variant/50 opacity-60"
                    >
                      Cancel Order
                    </button>
                    <p className="text-center text-[11px] text-on-surface-variant">
                      Cannot be cancelled once cooking has started.
                    </p>
                  </div>
                ) : null}
              </article>
            );
          })
        )}
      </div>

      <Modal
        open={!!cancelTarget}
        title="Batalkan pesanan ini?"
        eyebrow={cancelTarget ? `Order #${cancelTarget.id.slice(0, 8)}` : undefined}
        onClose={() => {
          if (cancelling) return;
          setCancelTarget(null);
          setCancelError("");
        }}
        footer={
          <>
            <button
              type="button"
              className={secondaryButtonClass}
              onClick={() => {
                setCancelTarget(null);
                setCancelError("");
              }}
              disabled={cancelling}
            >
              Kembali
            </button>
            <button
              type="button"
              className="inline-flex items-center justify-center rounded-sm bg-error px-4 py-2.5 text-sm font-bold text-on-error transition-colors hover:bg-error/90 disabled:cursor-not-allowed disabled:opacity-50"
              onClick={() => void cancelOrder()}
              disabled={cancelling}
            >
              {cancelling ? "Membatalkan…" : "Ya, Batalkan"}
            </button>
          </>
        }
      >
        <div className="flex flex-col gap-3">
          <p className="text-sm text-on-surface">Pesanan ini akan dibatalkan dan tidak diproses oleh dapur.</p>
          {cancelError ? <ErrorBanner message={cancelError} /> : null}
        </div>
      </Modal>

      {toast ? <Toast message={toast.message} tone={toast.tone} onClose={() => setToast(null)} /> : null}
    </div>
  );
}
