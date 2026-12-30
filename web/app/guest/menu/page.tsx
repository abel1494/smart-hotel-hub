"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useGuestAuth } from "@/components/guest-auth-provider";
import { ApiError, apiRequest } from "@/lib/api";
import type { CartItem, MenuItem } from "@/lib/guest-types";
import { formatCurrency } from "@/lib/format";
import { useRealtime } from "@/hooks/use-realtime";
import { ErrorBanner, LoadingBlock, Toast, inputClass, labelClass, primaryButtonClass } from "@/components/ui";

const TABS = [
  { value: "food", label: "Food" },
  { value: "beverage", label: "Drinks" },
  { value: "amenities", label: "Amenities" },
];

export default function GuestMenuPage() {
  const { session, me, loading, logout, refreshMe } = useGuestAuth();
  const router = useRouter();
  const [items, setItems] = useState<MenuItem[]>([]);
  const [fetching, setFetching] = useState(true);
  const [activeTab, setActiveTab] = useState("food");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState<{ message: string; tone: "success" | "error" } | null>(null);

  const handleUnauthorized = useCallback(() => {
    logout();
    router.replace("/guest/login");
  }, [logout, router]);

  const loadMenu = useCallback(async () => {
    if (!session) return;
    try {
      const res = await apiRequest<{ items: MenuItem[] }>("/api/menu", { token: session.token });
      const available = (res.items ?? []).filter((item) => item.is_available);
      setItems(available);
      setCart((current) =>
        current.filter((cartItem) => available.some((item) => item.id === cartItem.menu_item_id)),
      );
      setError("");
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        handleUnauthorized();
        return;
      }
      setError(err instanceof Error ? err.message : "Unable to load menu.");
    } finally {
      setFetching(false);
    }
  }, [session, handleUnauthorized]);

  useEffect(() => {
    if (!loading && !session) router.replace("/guest/login");
  }, [loading, session, router]);

  useEffect(() => {
    if (session) void loadMenu();
  }, [session, loadMenu]);

  const handleRealtime = useCallback(
    (event: { type: string }) => {
      if (event.type === "menu.availability_updated") void loadMenu();
    },
    [loadMenu],
  );
  useRealtime(handleRealtime, !!session, session?.token, () => {
    void refreshMe();
  });

  const filtered = items.filter((item) => item.is_available && item.category === activeTab);

  function addToCart(item: MenuItem) {
    setCart((current) => {
      const exists = current.find((c) => c.menu_item_id === item.id);
      if (exists) {
        return current.map((c) => (c.menu_item_id === item.id ? { ...c, quantity: c.quantity + 1 } : c));
      }
      return [...current, { menu_item_id: item.id, name: item.name, unit_price: item.price, quantity: 1 }];
    });
  }

  function updateQty(menuItemId: string, qty: number) {
    setCart((current) => {
      if (qty <= 0) return current.filter((c) => c.menu_item_id !== menuItemId);
      return current.map((c) => (c.menu_item_id === menuItemId ? { ...c, quantity: qty } : c));
    });
  }

  const cartTotal = cart.reduce((sum, c) => sum + c.unit_price * c.quantity, 0);
  const checkoutAt = me ? Date.parse(me.expected_checkout_at) : NaN;
  const isNearCheckout = !Number.isNaN(checkoutAt) && Date.now() >= checkoutAt - 60 * 60 * 1000;

  async function placeOrder() {
    if (cart.length === 0 || !session) return;
    setSubmitting(true);
    setError("");
    try {
      await apiRequest("/api/orders", {
        method: "POST",
        body: {
          note: note.trim(),
          items: cart.map((c) => ({ menu_item_id: c.menu_item_id, quantity: c.quantity })),
        },
        token: session.token,
      });
      setCart([]);
      setNote("");
      setToast({ message: "Room service order placed successfully!", tone: "success" });
      router.push("/guest");
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        handleUnauthorized();
        return;
      }
      if (err instanceof ApiError && err.status === 422) {
        setError(err.message || "This order can no longer be placed.");
        return;
      }
      setError(err instanceof Error ? err.message : "Failed to place order.");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) return <LoadingBlock label="Loading room service…" />;
  if (!session) return <LoadingBlock label="Redirecting…" />;

  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-display text-2xl font-bold text-oxford-blue">Room Service Menu</h1>

      {error ? <ErrorBanner message={error} /> : null}

      {isNearCheckout ? (
        <div className="rounded-sm border border-warning/40 bg-warning-container p-3 text-xs text-on-warning-container">
          New room service orders are closed within 1 hour of check-out.
        </div>
      ) : null}

      <div className="flex gap-2 border-b border-outline-variant pb-2">
        {TABS.map((tab) => (
          <button
            key={tab.value}
            type="button"
            onClick={() => setActiveTab(tab.value)}
            className={`flex-1 rounded-sm px-3 py-2 text-xs font-bold transition-colors ${
              activeTab === tab.value
                ? "bg-oxford-blue text-floral-white"
                : "bg-surface-container-lowest text-on-surface-variant"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {fetching ? (
        <LoadingBlock label="Loading menu items…" />
      ) : filtered.length === 0 ? (
        <div className="rounded-sm border border-dashed border-outline p-6 text-center text-xs text-on-surface-variant">
          No available items in this category.
        </div>
      ) : (
        <div className="grid gap-3">
          {filtered.map((item) => (
            <article
              key={item.id}
              className="flex items-center justify-between gap-4 rounded-sm border border-outline-variant bg-surface-container-lowest p-3.5 shadow-sm"
            >
              <div className="flex-1">
                <p className="font-bold text-on-surface">{item.name}</p>
                {item.description ? <p className="text-xs text-on-surface-variant line-clamp-2">{item.description}</p> : null}
                <p className="mt-1 text-xs font-bold text-oxford-blue">{formatCurrency(item.price)}</p>
              </div>
              <button
                type="button"
                disabled={isNearCheckout}
                onClick={() => addToCart(item)}
                className="rounded-sm bg-primary px-3 py-2 text-xs font-bold text-on-primary transition-colors hover:bg-primary-dark disabled:cursor-not-allowed disabled:opacity-50"
              >
                + Add
              </button>
            </article>
          ))}
        </div>
      )}

      {cart.length > 0 ? (
        <div className="rounded-lg border border-antique-brass bg-surface-container-low p-4 flex flex-col gap-3">
          <h2 className="font-display text-lg font-bold text-oxford-blue">Your Order</h2>
          <ul className="divide-y divide-outline-variant/65 text-xs">
            {cart.map((c) => (
              <li key={c.menu_item_id} className="py-2 flex items-center justify-between gap-3">
                <div>
                  <p className="font-bold text-on-surface">{c.name}</p>
                  <p className="text-on-surface-variant">{formatCurrency(c.unit_price)} each</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label={`Decrease ${c.name}`}
                    onClick={() => updateQty(c.menu_item_id, c.quantity - 1)}
                    className="h-6 w-6 rounded border border-outline bg-surface-container-lowest font-bold"
                  >
                    -
                  </button>
                  <span className="w-4 text-center text-xs font-bold">{c.quantity}</span>
                  <button
                    type="button"
                    aria-label={`Increase ${c.name}`}
                    onClick={() => updateQty(c.menu_item_id, c.quantity + 1)}
                    className="h-6 w-6 rounded border border-outline bg-surface-container-lowest font-bold"
                  >
                    +
                  </button>
                </div>
              </li>
            ))}
          </ul>

          <label className={labelClass}>
            Guest Note
            <input
              className={inputClass}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Quiet knock, extra napkins"
            />
          </label>

          <div className="flex items-center justify-between gap-3 border-t border-outline-variant pt-2">
            <span className="text-sm font-bold text-oxford-blue">Total: {formatCurrency(cartTotal)}</span>
            <button
              type="button"
              disabled={submitting || isNearCheckout}
              onClick={() => void placeOrder()}
              className={primaryButtonClass}
            >
              {submitting ? "Placing Order…" : "Place Order"}
            </button>
          </div>
        </div>
      ) : null}

      {toast ? <Toast message={toast.message} tone={toast.tone} onClose={() => setToast(null)} /> : null}
    </div>
  );
}
