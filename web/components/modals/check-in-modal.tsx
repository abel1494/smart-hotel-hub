"use client";

import { useEffect, useState } from "react";
import { ApiError, apiRequest } from "@/lib/api";
import { normalizeRoomStatus, roomTypeLabel, toLocalDateTimeInput } from "@/lib/format";
import type { Room } from "@/lib/types";
import { ErrorBanner, Modal, inputClass, labelClass, primaryButtonClass, secondaryButtonClass } from "@/components/ui";

function defaultCheckout() {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  date.setHours(12, 0, 0, 0);
  return toLocalDateTimeInput(date);
}

export function CheckInModal({
  open,
  rooms,
  initialRoom,
  onClose,
  onSuccess,
}: {
  open: boolean;
  rooms: Room[];
  initialRoom: Room | null;
  onClose: () => void;
  onSuccess: (message: string) => void;
}) {
  const availableRooms = rooms.filter((room) => {
    const status = normalizeRoomStatus(room.status);
    return status === "AVAILABLE" || status === "CLEANING";
  });
  const [roomId, setRoomId] = useState("");
  const [guestName, setGuestName] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [expectedCheckout, setExpectedCheckout] = useState(defaultCheckout());
  const [roomPaid, setRoomPaid] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setRoomId(initialRoom?.id ?? availableRooms[0]?.id ?? "");
    setGuestName("");
    setGuestEmail("");
    setExpectedCheckout(defaultCheckout());
    setRoomPaid(true);
    setError("");
    setSubmitting(false);
  }, [open, initialRoom]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!roomId) {
      setError("Select an available room.");
      return;
    }
    const checkoutDate = new Date(expectedCheckout);
    if (Number.isNaN(checkoutDate.getTime())) {
      setError("Enter a valid expected check-out time.");
      return;
    }
    setError("");
    setSubmitting(true);
    try {
      const response = await apiRequest<{
        stay: { guest_name: string };
        email_sent: boolean;
      }>("/api/stays/check-in", {
        method: "POST",
        body: {
          room_id: roomId,
          guest_name: guestName.trim(),
          guest_email: guestEmail.trim(),
          expected_checkout_at: checkoutDate.toISOString(),
          room_paid: roomPaid,
        },
      });
      const selectedRoom = rooms.find((room) => room.id === roomId);
      onSuccess(
        `${response.stay.guest_name} checked into Room ${selectedRoom?.room_number ?? ""}. ${
          response.email_sent ? "Access PIN emailed." : "Guest PIN email could not be sent."
        }`,
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Check-in failed.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      eyebrow="Front Office"
      title="Guest Check-In"
      footer={
        <>
          <button type="button" className={secondaryButtonClass} onClick={onClose} disabled={submitting}>
            Cancel
          </button>
          <button type="submit" form="check-in-form" className={primaryButtonClass} disabled={submitting || availableRooms.length === 0}>
            {submitting ? "Checking in…" : "Complete Check-In"}
          </button>
        </>
      }
    >
      <form id="check-in-form" className="flex flex-col gap-4" onSubmit={handleSubmit}>
        <ErrorBanner message={error} />
        <label className={labelClass}>
          Room
          <select
            className={inputClass}
            value={roomId}
            onChange={(event) => setRoomId(event.target.value)}
            required
          >
            {availableRooms.length === 0 ? <option value="">No available rooms</option> : null}
            {availableRooms.map((room) => (
              <option key={room.id} value={room.id}>
                Room {room.room_number} · {roomTypeLabel(room.room_type)} · Floor {room.floor}
              </option>
            ))}
          </select>
        </label>
        <label className={labelClass}>
          Guest Full Name
          <input
            className={inputClass}
            value={guestName}
            onChange={(event) => setGuestName(event.target.value)}
            placeholder="e.g. Aisha Rahman"
            required
          />
        </label>
        <label className={labelClass}>
          Guest Email
          <input
            className={inputClass}
            type="email"
            value={guestEmail}
            onChange={(event) => setGuestEmail(event.target.value)}
            placeholder="guest@example.com"
            required
          />
        </label>
        <label className={labelClass}>
          Expected Check-Out
          <input
            className={inputClass}
            type="datetime-local"
            value={expectedCheckout}
            onChange={(event) => setExpectedCheckout(event.target.value)}
            required
          />
        </label>
        <label className="flex items-start gap-3 rounded-sm border border-outline-variant bg-surface-container-low p-3 text-sm">
          <input
            type="checkbox"
            checked={roomPaid}
            onChange={(event) => setRoomPaid(event.target.checked)}
            className="mt-0.5 h-4 w-4 accent-[#203565]"
          />
          <span>
            <span className="block font-bold text-on-surface">Room charge already paid</span>
            <span className="block text-xs text-on-surface-variant">
              Marked as prepaid on the guest folio. Uncheck to collect at check-out.
            </span>
          </span>
        </label>
        <p className="flex items-start gap-2 text-xs text-on-surface-variant">
          <span className="material-symbols-outlined text-[16px]">info</span>
          A 6-digit access PIN will be generated and emailed to the guest automatically.
        </p>
      </form>
    </Modal>
  );
}
