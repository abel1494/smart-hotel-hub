"use client";

import { useEffect, useState } from "react";
import { apiRequest } from "@/lib/api";
import { ErrorBanner, Modal, inputClass, labelClass, primaryButtonClass, secondaryButtonClass } from "@/components/ui";
import type { Room } from "@/lib/types";

const ROOM_TYPES = [
  { value: "standard", label: "Standard" },
  { value: "deluxe", label: "Deluxe" },
  { value: "suite", label: "Suite" },
];

export function RoomModal({
  open,
  room,
  onClose,
  onSaved,
}: {
  open: boolean;
  room: Room | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [number, setNumber] = useState("");
  const [floor, setFloor] = useState("1");
  const [type, setType] = useState("standard");
  const [rate, setRate] = useState("500000");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setNumber(room?.room_number ?? "");
    setFloor(String(room?.floor ?? 1));
    setType(room?.room_type ? room.room_type.toLowerCase() : "standard");
    setRate(String(room?.rate_per_night ?? 500000));
    setError("");
    setSubmitting(false);
  }, [open, room]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const floorNum = Number(floor);
    const rateNum = Number(rate);
    if (!Number.isInteger(floorNum) || floorNum <= 0) {
      setError("Floor must be a positive number.");
      return;
    }
    if (!Number.isFinite(rateNum) || rateNum < 0) {
      setError("Rate per night must be a valid non-negative number.");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const payload = {
        room_number: number.trim(),
        floor: floorNum,
        room_type: type.trim(),
        rate_per_night: rateNum,
      };
      if (room) {
        await apiRequest(`/api/rooms/${room.id}`, { method: "PUT", body: payload });
        onSaved(`Room ${payload.room_number} updated.`);
      } else {
        await apiRequest("/api/rooms", { method: "POST", body: payload });
        onSaved(`Room ${payload.room_number} created.`);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save room.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      eyebrow="Rooms Management"
      title={room ? "Edit Room" : "Add Room"}
      footer={
        <>
          <button type="button" className={secondaryButtonClass} onClick={onClose} disabled={submitting}>
            Cancel
          </button>
          <button type="submit" form="room-form" className={primaryButtonClass} disabled={submitting}>
            {submitting ? "Saving…" : room ? "Save Changes" : "Create Room"}
          </button>
        </>
      }
    >
      <form id="room-form" onSubmit={handleSubmit} className="flex flex-col gap-4">
        <ErrorBanner message={error} />
        <label className={labelClass}>
          Room Number
          <input
            className={inputClass}
            value={number}
            onChange={(event) => setNumber(event.target.value)}
            placeholder="e.g. 101"
            required
          />
        </label>
        <div className="grid grid-cols-2 gap-4">
          <label className={labelClass}>
            Floor
            <input
              className={inputClass}
              type="number"
              min="1"
              step="1"
              value={floor}
              onChange={(event) => setFloor(event.target.value)}
              required
            />
          </label>
          <label className={labelClass}>
            Room Type
            <select
              className={inputClass}
              value={type}
              onChange={(event) => setType(event.target.value)}
              required
            >
              {ROOM_TYPES.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className={labelClass}>
          Rate per Night (IDR)
          <input
            className={inputClass}
            type="number"
            min="0"
            step="10000"
            value={rate}
            onChange={(event) => setRate(event.target.value)}
            required
          />
        </label>
      </form>
    </Modal>
  );
}
