"use client";

import { useEffect, useState } from "react";
import { apiRequest } from "@/lib/api";
import type { MenuItem } from "@/lib/types";
import { ErrorBanner, Modal, inputClass, labelClass, primaryButtonClass, secondaryButtonClass } from "@/components/ui";

const CATEGORY_OPTIONS = [
  { value: "food", label: "Food" },
  { value: "beverage", label: "Drinks" },
  { value: "amenities", label: "Amenities" },
];

export function MenuItemModal({
  open,
  item,
  defaultCategory = "food",
  onClose,
  onSaved,
}: {
  open: boolean;
  item: MenuItem | null;
  defaultCategory?: string;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("food");
  const [price, setPrice] = useState("0");
  const [available, setAvailable] = useState(true);
  const [imageUrl, setImageUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setName(item?.name ?? "");
    setDescription(item?.description ?? "");
    setCategory(item?.category ?? defaultCategory);
    setPrice(String(item?.price ?? 0));
    setAvailable(item?.is_available ?? true);
    setImageUrl(item?.image_url ?? "");
    setError("");
    setSubmitting(false);
    setUploading(false);
  }, [open, item, defaultCategory]);

  async function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError("");
    try {
      const formData = new FormData();
      formData.append("image", file);
      const token = window.localStorage.getItem("caelum_admin_session");
      let rawToken = "";
      if (token) {
        try {
          rawToken = (JSON.parse(token) as { token: string }).token;
        } catch {
          // Ignore malformed cached session data.
        }
      }
      const apiBase = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/$/, "");
      const res = await fetch(`${apiBase}/api/menu/upload`, {
        method: "POST",
        headers: rawToken ? { Authorization: `Bearer ${rawToken}` } : {},
        body: formData,
      });
      const data = (await res.json()) as { image_url?: string; error?: string };
      if (!res.ok || !data.image_url) {
        throw new Error(data.error || "Failed to upload image.");
      }
      setImageUrl(data.image_url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Image upload failed.");
    } finally {
      setUploading(false);
    }
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const numericPrice = Number(price);
    if (!Number.isFinite(numericPrice) || numericPrice < 0) {
      setError("Price must be a valid non-negative number.");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const payload = {
        name: name.trim(),
        description: description.trim(),
        category,
        price: numericPrice,
        is_available: available,
        image_url: imageUrl.trim(),
      };
      if (item) {
        await apiRequest(`/api/menu/${item.id}`, { method: "PUT", body: payload });
        onSaved(`"${payload.name}" updated.`);
      } else {
        await apiRequest("/api/menu", { method: "POST", body: payload });
        onSaved(`"${payload.name}" added to the menu.`);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save menu item.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      eyebrow="Catalog Management"
      title={item ? "Edit Menu Item" : "Add Menu Item"}
      wide
      footer={
        <>
          <button type="button" className={secondaryButtonClass} onClick={onClose} disabled={submitting}>
            Cancel
          </button>
          <button type="submit" form="menu-item-form" className={primaryButtonClass} disabled={submitting || uploading}>
            {submitting ? "Saving…" : item ? "Save Changes" : "Add Item"}
          </button>
        </>
      }
    >
      <form id="menu-item-form" onSubmit={handleSubmit} className="flex flex-col gap-4">
        <ErrorBanner message={error} />
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={`${labelClass} sm:col-span-2`}>
            Item Name
            <input
              className={inputClass}
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="e.g. Nasi Goreng Kampung"
              required
            />
          </label>
          <label className={labelClass}>
            Category
            <select className={inputClass} value={category} onChange={(event) => setCategory(event.target.value)}>
              {CATEGORY_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <label className={labelClass}>
            Price (IDR)
            <input
              className={inputClass}
              type="number"
              min="0"
              step="500"
              value={price}
              onChange={(event) => setPrice(event.target.value)}
              required
            />
          </label>
          <label className={`${labelClass} sm:col-span-2`}>
            Description
            <textarea
              className={`${inputClass} min-h-20 resize-y`}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Short description shown to guests"
            />
          </label>
          <label className={`${labelClass} sm:col-span-2`}>
            Menu Image
            <div className="flex items-center gap-4">
              <input
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="text-xs file:mr-4 file:rounded-sm file:border-0 file:bg-surface-container file:px-4 file:py-2 file:text-xs file:font-bold file:text-oxford-blue hover:file:bg-surface-container-low"
              />
              {uploading ? <span className="text-xs text-on-surface-variant">Uploading…</span> : null}
              {imageUrl ? (
                <span className="truncate text-xs font-mono text-success">Uploaded: {imageUrl}</span>
              ) : null}
            </div>
          </label>
        </div>
        <label className="flex items-center gap-3 rounded-sm border border-outline-variant bg-surface-container-low px-3 py-2.5 text-sm">
          <input
            type="checkbox"
            checked={available}
            onChange={(event) => setAvailable(event.target.checked)}
            className="h-4 w-4 accent-[#203565]"
          />
          <span className="font-bold text-on-surface">Available for guest ordering</span>
        </label>
      </form>
    </Modal>
  );
}
