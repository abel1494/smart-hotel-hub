"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { apiRequest } from "@/lib/api";
import type { Order } from "@/lib/types";
import { formatCurrency, formatDuration } from "@/lib/format";
import { useRealtime } from "@/hooks/use-realtime";
import { Badge, ErrorBanner, LoadingBlock, PageHeader, Toast, secondaryButtonClass } from "@/components/ui";

const COLUMNS = [
  { status: "PENDING", title: "Pending", subtitle: "New tickets", icon: "inbox", next: "COOKING", action: "Start Cooking" },
  { status: "COOKING", title: "Cooking", subtitle: "In the kitchen", icon: "local_fire_department", next: "READY", action: "Mark Ready" },
  { status: "READY", title: "Ready", subtitle: "Awaiting runner", icon: "room_service", next: null, action: "" },
] as const;

export default function OrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState<{ message: string; tone: "success" | "error" } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const loadOrders = useCallback(async () => {
    try {
      const response = await apiRequest<{ orders: Order[] }>("/api/orders");
      setOrders(response.orders ?? []);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load order queue.");
    }
  }, []);

  useEffect(() => {
    setLoading(true);
    void loadOrders().finally(() => setLoading(false));
  }, [loadOrders]);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const handleRealtime = useCallback(
    (event: { type: string }) => {
      if (event.type === "order.created" || event.type === "order.status_updated") {
        void loadOrders();
      }
    },
    [loadOrders],
  );
  const connected = useRealtime(handleRealtime);

  const foodOrders = useMemo(() => orders.filter((order) => order.type === "food"), [orders]);

  async function advance(order: Order, nextStatus: string) {
    setBusyId(order.id);
    try {
      const response = await apiRequest<{ order: Order }>(`/api/orders/${order.id}/status`, {
        method: "PATCH",
        body: { status: nextStatus },
      });
      setOrders((current) => current.map((item) => (item.id === order.id ? response.order : item)));
    } catch (err) {
      setToast({ message: err instanceof Error ? err.message : "Unable to update ticket.", tone: "error" });
      void loadOrders();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="flex flex-col gap-7">
      <PageHeader
        title="Kitchen Display System"
        subtitle="Live culinary queue from every guest room, routed in real time."
        actions={
          <>
            <span className="inline-flex items-center gap-2 rounded-sm border border-outline-variant bg-surface-container-lowest px-3 py-2 text-xs font-bold text-on-surface-variant">
              <span className={`h-2 w-2 rounded-full ${connected ? "bg-success" : "bg-antique-brass animate-pulse-soft"}`} />
              {connected ? "Live" : "Connecting…"}
            </span>
            <button type="button" className={secondaryButtonClass} onClick={() => void loadOrders()}>
              <span className="material-symbols-outlined text-[18px]">refresh</span>
              Refresh
            </button>
          </>
        }
      />

      {error ? <ErrorBanner message={error} /> : null}

      {loading ? (
        <LoadingBlock label="Loading kitchen queue…" />
      ) : (
        <section className="grid gap-5 xl:grid-cols-3" aria-label="Kitchen order board">
          {COLUMNS.map((column) => {
            const columnOrders = foodOrders.filter((order) => order.status === column.status);
            return (
              <div
                key={column.status}
                className="flex min-h-[240px] flex-col gap-3 rounded-lg border border-antique-brass/60 bg-surface-container-low p-4"
              >
                <header className="flex items-center justify-between gap-3 border-b border-outline-variant pb-3">
                  <div className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-[22px] text-space-cadet">{column.icon}</span>
                    <div>
                      <h2 className="font-display text-xl font-bold text-oxford-blue">{column.title}</h2>
                      <p className="text-[11px] text-on-surface-variant">{column.subtitle}</p>
                    </div>
                  </div>
                  <Badge tone={column.status === "READY" ? "success" : column.status === "COOKING" ? "warning" : "sand"}>
                    {columnOrders.length}
                  </Badge>
                </header>

                {columnOrders.length === 0 ? (
                  <div className="flex flex-1 flex-col items-center justify-center gap-1 rounded-sm border border-dashed border-outline/70 py-10 text-center">
                    <span className="material-symbols-outlined text-[28px] text-on-surface-variant/60">
                      {column.status === "READY" ? "room_service" : "restaurant"}
                    </span>
                    <p className="text-xs font-bold text-on-surface-variant">No {column.title.toLowerCase()} tickets</p>
                  </div>
                ) : (
                  columnOrders.map((order) => {
                    const elapsed = Math.floor((now - Date.parse(order.created_at)) / 1000);
                    const urgent = elapsed >= 15 * 60;
                    const watch = elapsed >= 8 * 60 && !urgent;
                    return (
                      <article
                        key={order.id}
                        className="flex flex-col gap-3 rounded-sm border border-outline-variant bg-surface-container-lowest p-4 shadow-sm"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="font-mono text-xl font-bold text-oxford-blue">Room {order.room_number}</p>
                            <p className="text-xs font-bold text-on-surface">{order.guest_name}</p>
                            <p className="mt-0.5 font-mono text-[10px] uppercase text-on-surface-variant">
                              #{order.id.slice(0, 8)}
                            </p>
                          </div>
                          <Badge tone={urgent ? "error" : watch ? "warning" : "sand"} className="font-mono text-xs">
                            {formatDuration(elapsed)}
                          </Badge>
                        </div>

                        <ul className="divide-y divide-outline-variant/60 border-y border-outline-variant/60 py-1 text-sm">
                          {order.items.map((item) => (
                            <li key={item.id} className="flex items-start justify-between gap-3 py-2">
                              <span className="text-on-surface">
                                <span className="mr-2 font-mono font-bold text-space-cadet">{item.quantity}×</span>
                                {item.name}
                              </span>
                            </li>
                          ))}
                        </ul>

                        {order.note ? (
                          <p className="flex items-start gap-1.5 rounded-sm bg-warning-container px-2.5 py-2 text-xs text-on-warning-container">
                            <span className="material-symbols-outlined text-[15px]">sticky_note_2</span>
                            <span>{order.note}</span>
                          </p>
                        ) : null}

                        <div className="flex items-center justify-between gap-3">
                          <span className="font-mono text-xs font-bold text-on-surface-variant">
                            {formatCurrency(order.total_amount)}
                          </span>
                          {column.next ? (
                            <button
                              type="button"
                              disabled={busyId === order.id}
                              onClick={() => void advance(order, column.next)}
                              className="inline-flex items-center gap-1.5 rounded-sm bg-primary px-3 py-2 text-xs font-bold text-on-primary transition-colors hover:bg-primary-dark disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              {busyId === order.id ? "Updating…" : column.action}
                              {busyId !== order.id ? (
                                <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
                              ) : null}
                            </button>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xs font-bold text-success">
                              <span className="material-symbols-outlined text-[16px]">check_circle</span>
                              Awaiting runner
                            </span>
                          )}
                        </div>
                      </article>
                    );
                  })
                )}
              </div>
            );
          })}
        </section>
      )}

      {toast ? <Toast message={toast.message} tone={toast.tone} onClose={() => setToast(null)} /> : null}
    </div>
  );
}
