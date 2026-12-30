"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useGuestAuth } from "@/components/guest-auth-provider";
import { ApiError, apiRequest } from "@/lib/api";
import type { CartItem, MenuItem } from "@/lib/guest-types";
import { formatCurrency } from "@/lib/format";
import { useRealtime } from "@/hooks/use-realtime";
import {
  ErrorBanner,
  LoadingBlock,
  Modal,
  inputClass,
  labelClass,
  primaryButtonClass,
  secondaryButtonClass,
} from "@/components/ui";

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
  const [selectedItem, setSelectedItem] = useState<MenuItem | null>(null);
  const [selectedQty, setSelectedQty] = useState(1);
  const [selectedNote, setSelectedNote] = useState("");
  const [showReceipt, setShowReceipt] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [orderError, setOrderError] = useState("");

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
  const cartTotal = cart.reduce((sum, c) => sum + c.unit_price * c.quantity, 0);
  const totalItems = cart.reduce((sum, c) => sum + c.quantity, 0);
  const checkoutAt = me ? Date.parse(me.expected_checkout_at) : NaN;
  const isNearCheckout = !Number.isNaN(checkoutAt) && Date.now() >= checkoutAt - 60 * 60 * 1000;

  function openAddModal(item: MenuItem) {
    if (isNearCheckout) return;
    setSelectedItem(item);
    setSelectedQty(1);
    setSelectedNote("");
  }

  function closeAddModal() {
    setSelectedItem(null);
    setSelectedQty(1);
    setSelectedNote("");
  }

  function addSelectedToCart() {
    if (!selectedItem || isNearCheckout) return;
    const note = selectedNote.trim();
    setCart((current) => {
      const exists = current.find((c) => c.menu_item_id === selectedItem.id);
      if (exists) {
        return current.map((c) =>
          c.menu_item_id === selectedItem.id
            ? { ...c, quantity: c.quantity + selectedQty, note: note || c.note }
            : c,
        );
      }
      return [
        ...current,
        {
          menu_item_id: selectedItem.id,
          name: selectedItem.name,
          unit_price: selectedItem.price,
          quantity: selectedQty,
          note,
        },
      ];
    });
    closeAddModal();
  }

  function updateQty(menuItemId: string, qty: number) {
    setCart((current) => {
      if (qty <= 0) return current.filter((c) => c.menu_item_id !== menuItemId);
      return current.map((c) => (c.menu_item_id === menuItemId ? { ...c, quantity: qty } : c));
    });
  }

  function openReceipt() {
    if (cart.length === 0 || isNearCheckout) return;
    setOrderError("");
    setShowReceipt(true);
  }

  function closeReceipt() {
    if (submitting) return;
    setShowReceipt(false);
    setOrderError("");
  }

  function buildOrderNote() {
    return cart
      .filter((c) => c.note.trim())
      .map((c) => `${c.name}: ${c.note.trim()}`)
      .join("; ");
  }

  async function confirmOrder() {
    if (cart.length === 0 || !session || submitting) return;
    setSubmitting(true);
    setOrderError("");
    try {
      await apiRequest("/api/orders", {
        method: "POST",
        body: {
          note: buildOrderNote(),
          items: cart.map((c) => ({ menu_item_id: c.menu_item_id, quantity: c.quantity })),
        },
        token: session.token,
      });
      setCart([]);
      setShowReceipt(false);
      router.push("/guest");
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        handleUnauthorized();
        return;
      }
      if (err instanceof ApiError && err.status === 422) {
        setOrderError(err.message || "This order can no longer be placed.");
        return;
      }
      setOrderError(err instanceof Error ? err.message : "Failed to place order.");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) return <LoadingBlock label="Loading room service…" />;
  if (!session) return <LoadingBlock label="Redirecting…" />;

  return (
    <div className={`flex flex-col gap-6 ${cart.length > 0 ? "pb-20" : ""}`}>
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
          {filtered.map((item) => {
            const cartItem = cart.find((c) => c.menu_item_id === item.id);
            const cartQty = cartItem?.quantity ?? 0;
            return (
              <article
                key={item.id}
                className="flex items-center justify-between gap-4 rounded-sm border border-outline-variant bg-surface-container-lowest p-3.5 shadow-sm"
              >
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-on-surface">{item.name}</p>
                  {item.description ? (
                    <p className="line-clamp-2 text-xs text-on-surface-variant">{item.description}</p>
                  ) : null}
                  <p className="mt-1 text-xs font-bold text-oxford-blue">{formatCurrency(item.price)}</p>
                </div>

                {cartQty > 0 ? (
                  <div className="flex shrink-0 items-center gap-1 rounded-full border border-outline bg-surface-container-lowest p-1">
                    <button
                      type="button"
                      aria-label={`Decrease ${item.name}`}
                      onClick={() => updateQty(item.id, cartQty - 1)}
                      className="flex h-7 w-7 items-center justify-center rounded-full text-sm font-bold text-on-surface transition-colors hover:bg-surface-container"
                    >
                      -
                    </button>
                    <span className="min-w-5 text-center text-xs font-bold text-oxford-blue">{cartQty}</span>
                    <button
                      type="button"
                      aria-label={`Increase ${item.name}`}
                      onClick={() => updateQty(item.id, cartQty + 1)}
                      disabled={isNearCheckout}
                      className="flex h-7 w-7 items-center justify-center rounded-full text-sm font-bold text-oxford-blue transition-colors hover:bg-surface-container disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      +
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    aria-label={`Add ${item.name}`}
                    onClick={() => openAddModal(item)}
                    disabled={isNearCheckout}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-outline bg-surface-container-lowest text-oxford-blue transition-colors hover:border-antique-brass hover:bg-surface-container disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <span className="material-symbols-outlined text-[20px]">add</span>
                  </button>
                )}
              </article>
            );
          })}
        </div>
      )}

      {cart.length > 0 ? (
        <div className="fixed bottom-[60px] left-1/2 z-30 w-full max-w-md -translate-x-1/2 px-5">
          <div className="flex items-center gap-3 rounded-t-xl border border-b-0 border-antique-brass/60 bg-oxford-blue px-4 py-3 text-floral-white shadow-[0_-8px_24px_rgba(13,30,59,0.18)]">
            <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-antique-brass/60 bg-white/5">
              <span className="material-symbols-outlined text-[21px]">shopping_bag</span>
              <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-desert-sand px-1 text-[10px] font-bold text-oxford-blue">
                {totalItems}
              </span>
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-desert-sand">Total Pesanan</p>
              <p className="text-sm font-bold">{formatCurrency(cartTotal)}</p>
            </div>
            <button
              type="button"
              onClick={openReceipt}
              disabled={isNearCheckout || submitting}
              className="shrink-0 rounded-sm bg-desert-sand px-4 py-2 text-xs font-bold text-oxford-blue transition-colors hover:bg-antique-brass disabled:cursor-not-allowed disabled:opacity-50"
            >
              Order
            </button>
          </div>
        </div>
      ) : null}

      <Modal
        open={!!selectedItem}
        title={selectedItem?.name ?? "Add Item"}
        eyebrow="Add to Order"
        onClose={closeAddModal}
        footer={
          <>
            <button type="button" className={secondaryButtonClass} onClick={closeAddModal}>
              Kembali
            </button>
            <button
              type="button"
              className={primaryButtonClass}
              onClick={addSelectedToCart}
              disabled={isNearCheckout}
            >
              Tambah Pesanan
            </button>
          </>
        }
      >
        {selectedItem ? (
          <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-bold text-oxford-blue">{formatCurrency(selectedItem.price)}</p>
              {selectedItem.description ? (
                <p className="text-right text-xs text-on-surface-variant">{selectedItem.description}</p>
              ) : null}
            </div>

            <div className="flex items-center justify-between gap-3 rounded-sm border border-outline-variant bg-surface-container-low p-3">
              <span className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">Quantity</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  onClick={() => setSelectedQty((q) => Math.max(1, q - 1))}
                  disabled={selectedQty <= 1}
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-outline bg-surface-container-lowest text-sm font-bold text-on-surface transition-colors hover:bg-surface-container disabled:cursor-not-allowed disabled:opacity-40"
                >
                  -
                </button>
                <span className="min-w-5 text-center text-sm font-bold text-oxford-blue">{selectedQty}</span>
                <button
                  type="button"
                  aria-label="Increase quantity"
                  onClick={() => setSelectedQty((q) => q + 1)}
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-outline bg-surface-container-lowest text-sm font-bold text-oxford-blue transition-colors hover:bg-surface-container"
                >
                  +
                </button>
              </div>
            </div>

            <label className={labelClass}>
              Catatan (opsional)
              <input
                className={inputClass}
                value={selectedNote}
                onChange={(e) => setSelectedNote(e.target.value)}
                placeholder="Contoh: Tidak pedas, tanpa es"
                maxLength={200}
              />
            </label>
          </div>
        ) : null}
      </Modal>

      <Modal
        open={showReceipt}
        title="Konfirmasi Pesanan"
        eyebrow="Mini Receipt"
        onClose={closeReceipt}
        footer={
          <>
            <button
              type="button"
              className={secondaryButtonClass}
              onClick={closeReceipt}
              disabled={submitting}
            >
              Kembali
            </button>
            <button
              type="button"
              className={primaryButtonClass}
              onClick={() => void confirmOrder()}
              disabled={submitting || cart.length === 0 || isNearCheckout}
            >
              {submitting ? "Mengirim…" : "Confirm Order"}
            </button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          {orderError ? <ErrorBanner message={orderError} /> : null}

          <ul className="flex flex-col gap-3">
            {cart.map((c) => (
              <li key={c.menu_item_id}>
                <div className="flex items-start justify-between gap-3 text-sm">
                  <span className="font-bold text-on-surface">
                    {c.quantity}× {c.name}
                  </span>
                  <span className="shrink-0 font-bold text-oxford-blue">
                    {formatCurrency(c.unit_price * c.quantity)}
                  </span>
                </div>
                {c.note ? (
                  <p className="mt-1 text-xs text-on-surface-variant">Catatan: {c.note}</p>
                ) : null}
              </li>
            ))}
          </ul>

          <div className="flex items-center justify-between border-t border-dashed border-outline pt-3">
            <span className="text-sm font-bold text-on-surface">Total</span>
            <span className="text-base font-bold text-oxford-blue">{formatCurrency(cartTotal)}</span>
          </div>

          <p className="rounded-sm border border-antique-brass/50 bg-surface-container-low p-3 text-xs leading-relaxed text-on-surface-variant">
            Tagihan akan otomatis masuk ke Folio kamar dan dibayar saat Check-Out.
          </p>
        </div>
      </Modal>
    </div>
  );
}
