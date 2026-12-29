"use client";

import { useEffect, useState } from "react";
import { apiRequest } from "@/lib/api";
import { ErrorBanner, Modal, inputClass, labelClass, primaryButtonClass, secondaryButtonClass } from "@/components/ui";

export function FacilityModal({
  open,
  onClose,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [capacity, setCapacity] = useState("4");
  const [pricePerSlot, setPricePerSlot] = useState("0");
  const [openTime, setOpenTime] = useState("07:00");
  const [closeTime, setCloseTime] = useState("22:00");
  const [duration, setDuration] = useState("60");
  const [active, setActive] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setName("");
    setDescription("");
    setCapacity("4");
    setPricePerSlot("0");
    setOpenTime("07:00");
    setCloseTime("22:00");
    setDuration("60");
    setActive(true);
    setError("");
    setSubmitting(false);
  }, [open]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const capacityNumber = Number(capacity);
    const priceNumber = Number(pricePerSlot);
    const durationNumber = Number(duration);
    if (!Number.isInteger(capacityNumber) || capacityNumber <= 0) {
      setError("Capacity must be a positive whole number.");
      return;
    }
    if (!Number.isFinite(priceNumber) || priceNumber < 0) {
      setError("Price per slot must be a valid non-negative number.");
      return;
    }
    if (!Number.isInteger(durationNumber) || durationNumber <= 0) {
      setError("Slot duration must be a positive whole number of minutes.");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const response = await apiRequest<{ facility: { name: string } }>("/api/facilities", {
        method: "POST",
        body: {
          name: name.trim(),
          description: description.trim(),
          capacity: capacityNumber,
          price_per_slot: priceNumber,
          open_time: openTime,
          close_time: closeTime,
          slot_duration_minutes: durationNumber,
          is_active: active,
        },
      });
      onSaved(`${response.facility.name} added to facilities.`);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to create facility.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      eyebrow="Facilities"
      title="Add Facility"
      wide
      footer={
        <>
          <button type="button" className={secondaryButtonClass} onClick={onClose} disabled={submitting}>
            Cancel
          </button>
          <button type="submit" form="facility-form" className={primaryButtonClass} disabled={submitting}>
            {submitting ? "Saving…" : "Create Facility"}
          </button>
        </>
      }
    >
      <form id="facility-form" className="flex flex-col gap-4" onSubmit={handleSubmit}>
        <ErrorBanner message={error} />
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={`${labelClass} sm:col-span-2`}>
            Facility Name
            <input
              className={inputClass}
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="e.g. Meeting Pod A"
              required
            />
          </label>
          <label className={`${labelClass} sm:col-span-2`}>
            Description
            <textarea
              className={`${inputClass} min-h-20 resize-y`}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="What guests can expect"
            />
          </label>
          <label className={labelClass}>
            Capacity
            <input
              className={inputClass}
              type="number"
              min="1"
              step="1"
              value={capacity}
              onChange={(event) => setCapacity(event.target.value)}
              required
            />
          </label>
          <label className={labelClass}>
            Price per Slot (IDR)
            <input
              className={inputClass}
              type="number"
              min="0"
              step="5000"
              value={pricePerSlot}
              onChange={(event) => setPricePerSlot(event.target.value)}
              required
            />
          </label>
          <label className={labelClass}>
            Open Time
            <input
              className={inputClass}
              type="time"
              value={openTime}
              onChange={(event) => setOpenTime(event.target.value)}
              required
            />
          </label>
          <label className={labelClass}>
            Close Time
            <input
              className={inputClass}
              type="time"
              value={closeTime}
              onChange={(event) => setCloseTime(event.target.value)}
              required
            />
          </label>
          <label className={labelClass}>
            Slot Duration (minutes)
            <input
              className={inputClass}
              type="number"
              min="1"
              step="1"
              value={duration}
              onChange={(event) => setDuration(event.target.value)}
              required
            />
          </label>
        </div>
        <label className="flex items-center gap-3 rounded-sm border border-outline-variant bg-surface-container-low px-3 py-2.5 text-sm">
          <input
            type="checkbox"
            checked={active}
            onChange={(event) => setActive(event.target.checked)}
            className="h-4 w-4 accent-[#203565]"
          />
          <span className="font-bold text-on-surface">Open for guest bookings</span>
        </label>
      </form>
    </Modal>
  );
}
