"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import { useGuestAuth } from "@/components/guest-auth-provider";
import { ApiError, apiRequest } from "@/lib/api";
import type { Facility, GuestFacilityBooking } from "@/lib/guest-types";
import { formatCurrency, formatSlot, qrPassStatus } from "@/lib/format";
import { Badge, ErrorBanner, LoadingBlock, Toast, inputClass, labelClass, primaryButtonClass } from "@/components/ui";

export default function GuestFacilitiesPage() {
  const { session, loading, logout } = useGuestAuth();
  const router = useRouter();
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [bookings, setBookings] = useState<GuestFacilityBooking[]>([]);
  const [fetching, setFetching] = useState(true);
  const [selectedFacilityId, setSelectedFacilityId] = useState("");
  const [slotStart, setSlotStart] = useState("");
  const [duration, setDuration] = useState("60");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState<{ message: string; tone: "success" | "error" } | null>(null);

  const handleUnauthorized = useCallback(() => {
    logout();
    router.replace("/guest/login");
  }, [logout, router]);

  const loadData = useCallback(async () => {
    if (!session) return;
    try {
      const [facRes, bookRes] = await Promise.all([
        apiRequest<{ facilities: Facility[] }>("/api/facilities", { token: session.token }),
        apiRequest<{ bookings: GuestFacilityBooking[] }>("/api/guest/bookings", { token: session.token }),
      ]);
      const openFacs = (facRes.facilities ?? []).filter((f) => f.is_active);
      setFacilities(openFacs);
      setSelectedFacilityId((current) => {
        if (current && openFacs.some((f) => f.id === current)) return current;
        return openFacs[0]?.id ?? "";
      });
      setBookings(bookRes.bookings ?? []);
      setError("");
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        handleUnauthorized();
        return;
      }
      setError(err instanceof Error ? err.message : "Unable to load facilities.");
    } finally {
      setFetching(false);
    }
  }, [session, handleUnauthorized]);

  useEffect(() => {
    if (!loading && !session) router.replace("/guest/login");
  }, [loading, session, router]);

  useEffect(() => {
    if (session) void loadData();
  }, [session, loadData]);

  useEffect(() => {
    if (!session) return;
    const refresh = () => {
      if (document.visibilityState === "visible") void loadData();
    };
    const timer = window.setInterval(refresh, 20000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [session, loadData]);

  function handleFacilityChange(id: string) {
    setSelectedFacilityId(id);
    const chosen = facilities.find((f) => f.id === id);
    if (chosen) setDuration(String(chosen.slot_duration_minutes || 60));
  }

  async function bookSlot(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!selectedFacilityId || !slotStart || !session) return;
    setSubmitting(true);
    setError("");
    try {
      const startDate = new Date(slotStart);
      if (Number.isNaN(startDate.getTime())) {
        setError("Invalid slot start time.");
        return;
      }
      await apiRequest("/api/facilities/bookings", {
        method: "POST",
        body: {
          facility_id: selectedFacilityId,
          slot_start: startDate.toISOString(),
          duration_minutes: Number(duration),
        },
        token: session.token,
      });
      setSlotStart("");
      setToast({ message: "Facility slot booked. Your QR pass is ready.", tone: "success" });
      await loadData();
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        handleUnauthorized();
        return;
      }
      setError(err instanceof Error ? err.message : "Booking failed. Please try another slot.");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) return <LoadingBlock label="Loading facilities…" />;
  if (!session) return <LoadingBlock label="Redirecting…" />;

  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-display text-2xl font-bold text-oxford-blue">Facilities &amp; QR Pass</h1>

      {error ? <ErrorBanner message={error} /> : null}

      <form
        onSubmit={bookSlot}
        className="rounded-lg border border-antique-brass/60 bg-surface-container-lowest p-4 flex flex-col gap-4 shadow-sm"
      >
        <h2 className="font-display text-lg font-bold text-oxford-blue">Book a Slot</h2>

        <label className={labelClass}>
          Facility
          <select
            className={inputClass}
            value={selectedFacilityId}
            onChange={(e) => handleFacilityChange(e.target.value)}
            required
          >
            {facilities.length === 0 ? <option value="">No facilities available</option> : null}
            {facilities.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name} · max {f.capacity} · {formatCurrency(f.price_per_slot)}
              </option>
            ))}
          </select>
        </label>

        <label className={labelClass}>
          Slot Start Time
          <input
            className={inputClass}
            type="datetime-local"
            value={slotStart}
            onChange={(e) => setSlotStart(e.target.value)}
            required
          />
        </label>

        <label className={labelClass}>
          Duration (Minutes)
          <input
            className={inputClass}
            type="number"
            min="15"
            step="15"
            value={duration}
            onChange={(e) => setDuration(e.target.value)}
            required
          />
        </label>

        <button type="submit" className={primaryButtonClass} disabled={submitting || facilities.length === 0}>
          {submitting ? "Booking…" : "Confirm Booking"}
        </button>
      </form>

      <div className="flex flex-col gap-4">
        <h2 className="font-display text-lg font-bold text-oxford-blue">Your QR Passes</h2>
        {fetching ? (
          <LoadingBlock label="Loading passes…" />
        ) : bookings.length === 0 ? (
          <div className="rounded-sm border border-dashed border-outline p-6 text-center text-xs text-on-surface-variant">
            No facility bookings yet.
          </div>
        ) : (
          bookings.map((booking) => {
            const status = qrPassStatus(booking);
            return (
              <article
                key={booking.id}
                className="rounded-lg border border-outline-variant bg-surface-container-lowest p-4 shadow-sm flex flex-col items-center gap-4"
              >
                <div className="w-full flex items-start justify-between gap-3">
                  <div className="text-left">
                    <p className="font-bold text-on-surface">{booking.facility_name}</p>
                    <p className="text-xs text-on-surface-variant">{formatSlot(booking.slot_start, booking.slot_end)}</p>
                    <p className="mt-1 text-[11px] text-on-surface-variant">
                      {formatCurrency(booking.fee_amount)} · {booking.payment_status}
                    </p>
                  </div>
                  <Badge tone={status === "VALID" ? "success" : status === "USED" ? "dark" : "error"}>
                    {status}
                  </Badge>
                </div>

                {status === "VALID" ? (
                  <>
                    <div className="p-3 bg-white rounded-md border border-antique-brass/30">
                      <QRCodeSVG value={booking.qr_pass_token} size={172} level="M" />
                    </div>
                    <p className="text-[10px] text-on-surface-variant break-all text-center">{booking.qr_pass_token}</p>
                  </>
                ) : (
                  <div className="w-full rounded-sm border border-dashed border-outline p-5 text-center">
                    <span className="material-symbols-outlined text-[28px] text-on-surface-variant/70">
                      {status === "USED" ? "check_circle" : "event_busy"}
                    </span>
                    <p className="mt-1 text-xs font-bold text-on-surface">
                      {status === "USED" ? "Pass already used" : "Pass expired"}
                    </p>
                  </div>
                )}
              </article>
            );
          })
        )}
      </div>

      {toast ? <Toast message={toast.message} tone={toast.tone} onClose={() => setToast(null)} /> : null}
    </div>
  );
}
