"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Pencil } from "lucide-react";
import { apiRequest } from "@/lib/api";
import { useAuth } from "@/components/auth-provider";
import type { MenuItem } from "@/lib/types";
import { categoryLabel, formatCurrency } from "@/lib/format";
import { useRealtime } from "@/hooks/use-realtime";
import {
  Badge,
  EmptyState,
  ErrorBanner,
  LoadingBlock,
  PageHeader,
  Toast,
  primaryButtonClass,
  secondaryButtonClass,
} from "@/components/ui";
import { MenuItemModal } from "@/components/modals/menu-item-modal";

const TABS = [
  { value: "all", label: "All" },
  { value: "food", label: "Food" },
  { value: "beverage", label: "Drinks" },
  { value: "amenities", label: "Amenities" },
];

export default function MenuPage() {
  const { user } = useAuth();
  const [items, setItems] = useState<MenuItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState<{ message: string; tone: "success" | "error" } | null>(null);
  const [activeTab, setActiveTab] = useState("all");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const canEdit = user?.role === "admin";
  const canToggle = user?.role === "admin" || user?.role === "kitchen";
  const addLabel = activeTab === "amenities" ? "Add Amenity" : "Add Menu";
  const defaultCategory = activeTab === "all" ? "food" : activeTab;

  const loadMenu = useCallback(async () => {
    try {
      const response = await apiRequest<{ items: MenuItem[] }>("/api/menu");
      setItems(response.items ?? []);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load menu.");
    }
  }, []);

  useEffect(() => {
    setLoading(true);
    void loadMenu().finally(() => setLoading(false));
  }, [loadMenu]);

  const handleRealtime = useCallback(
    (event: { type: string }) => {
      if (event.type === "menu.availability_updated") void loadMenu();
    },
    [loadMenu],
  );
  useRealtime(handleRealtime);

  const counts = useMemo(() => {
    const map: Record<string, number> = { all: items.length, food: 0, beverage: 0, amenities: 0 };
    items.forEach((item) => {
      map[item.category] = (map[item.category] ?? 0) + 1;
    });
    return map;
  }, [items]);

  const filtered = useMemo(
    () => (activeTab === "all" ? items : items.filter((item) => item.category === activeTab)),
    [items, activeTab],
  );

  async function toggleAvailability(item: MenuItem) {
    if (!canToggle) return;
    setBusyId(item.id);
    try {
      const response = await apiRequest<{ item: MenuItem }>(`/api/menu/${item.id}/availability`, {
        method: "PATCH",
        body: { is_available: !item.is_available },
      });
      setItems((current) => current.map((row) => (row.id === item.id ? response.item : row)));
      setToast({
        message: `${response.item.name} marked ${response.item.is_available ? "available" : "sold out"}.`,
        tone: "success",
      });
    } catch (err) {
      setToast({ message: err instanceof Error ? err.message : "Unable to update availability.", tone: "error" });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="flex flex-col gap-7">
      <PageHeader
        title="Catalog Management"
        subtitle={
          canEdit
            ? "Curate room service dishes, drinks, and amenities for guest ordering."
            : canToggle
              ? "Track stock and toggle availability from the kitchen."
              : "Read-only view of the room service catalogue."
        }
        actions={
          <>
            {!canEdit ? (
              <Badge tone="sand">
                <span className="material-symbols-outlined text-[14px]">visibility</span>
                {canToggle ? "Availability only" : "Read only"}
              </Badge>
            ) : null}
            <button type="button" className={secondaryButtonClass} onClick={() => void loadMenu()}>
              <span className="material-symbols-outlined text-[18px]">refresh</span>
              Refresh
            </button>
            {canEdit ? (
              <button
                type="button"
                className={primaryButtonClass}
                onClick={() => {
                  setEditingItem(null);
                  setModalOpen(true);
                }}
              >
                <span className="material-symbols-outlined text-[18px]">add</span>
                {addLabel}
              </button>
            ) : null}
          </>
        }
      />

      {error ? <ErrorBanner message={error} /> : null}

      <div className="flex flex-wrap gap-2 border-b border-outline-variant pb-3" role="tablist" aria-label="Menu categories">
        {TABS.map((tab) => (
          <button
            key={tab.value}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.value}
            onClick={() => setActiveTab(tab.value)}
            className={`inline-flex items-center gap-2 rounded-sm px-4 py-2 text-sm font-bold transition-colors ${
              activeTab === tab.value
                ? "bg-oxford-blue text-floral-white"
                : "bg-surface-container-lowest text-on-surface-variant hover:bg-surface-container"
            }`}
          >
            {tab.label}
            <span
              className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] ${
                activeTab === tab.value ? "bg-white/15 text-floral-white" : "bg-surface-variant text-on-surface-variant"
              }`}
            >
              {counts[tab.value] ?? 0}
            </span>
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingBlock label="Loading menu…" />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon="restaurant_menu"
          title={`No ${TABS.find((tab) => tab.value === activeTab)?.label.toLowerCase() ?? ""} items`}
          hint={
            canEdit
              ? `Use ${addLabel} to publish a new offering.`
              : "The kitchen has not published items in this category yet."
          }
        />
      ) : (
        <div className="overflow-x-auto rounded-sm border border-outline-variant bg-surface-container-lowest">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-surface-container text-[11px] font-bold uppercase tracking-wider">
              <tr>
                <th className="px-4 py-3">Item</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Price</th>
                <th className="px-4 py-3">Availability</th>
                {canEdit ? <th className="px-4 py-3 text-right">Action</th> : null}
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/60">
              {filtered.map((item) => (
                <tr key={item.id} className="hover:bg-surface-container-low">
                  <td className="px-4 py-3">
                    <p className="font-bold text-on-surface">{item.name}</p>
                    {item.description ? (
                      <p className="line-clamp-2 max-w-md text-xs text-on-surface-variant">{item.description}</p>
                    ) : null}
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone={item.category === "amenities" ? "warning" : item.category === "beverage" ? "dark" : "sand"}>
                      {categoryLabel(item.category)}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 font-mono text-sm font-bold text-oxford-blue">
                    {formatCurrency(item.price)}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={item.is_available}
                        aria-label={`Toggle availability for ${item.name}`}
                        disabled={!canToggle || busyId === item.id}
                        onClick={() => void toggleAvailability(item)}
                        className={`relative h-5 w-9 rounded-full transition-colors disabled:cursor-not-allowed ${
                          item.is_available ? "bg-success" : "bg-surface-variant"
                        } ${!canToggle ? "opacity-70" : ""}`}
                      >
                        <span
                          className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${
                            item.is_available ? "left-[18px]" : "left-0.5"
                          }`}
                        />
                      </button>
                      <span
                        className={`text-xs font-bold ${item.is_available ? "text-success" : "text-on-surface-variant"}`}
                      >
                        {item.is_available ? "Available" : "Sold Out"}
                      </span>
                    </div>
                  </td>
                  {canEdit ? (
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        title="Edit item"
                        aria-label="Edit item"
                        onClick={() => {
                          setEditingItem(item);
                          setModalOpen(true);
                        }}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-sm border border-outline bg-surface-container-lowest text-on-surface transition-colors hover:bg-surface-container"
                      >
                        <Pencil className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {canEdit ? (
        <MenuItemModal
          open={modalOpen}
          item={editingItem}
          defaultCategory={defaultCategory}
          onClose={() => setModalOpen(false)}
          onSaved={(message) => {
            setToast({ message, tone: "success" });
            void loadMenu();
          }}
        />
      ) : null}
      {toast ? <Toast message={toast.message} tone={toast.tone} onClose={() => setToast(null)} /> : null}
    </div>
  );
}
