"use client";

import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "@/lib/api";
import { useAuth } from "@/components/auth-provider";
import type { Facility, FacilityBooking } from "@/lib/types";
import { formatCurrency, formatSlot, formatTime, qrPassStatus } from "@/lib/format";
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
import { FacilityModal } from "@/components/modals/facility-modal";
import { EditFacilityModal } from "@/components/modals/edit-facility-modal";

function qrTone(status: string): "success" | "dark" | "error" {
  if (status === "VALID") return "success";
  if (status === "USED") return "dark";
  return "error";
}

export default function FacilitiesPage() {
  const { user } = useAuth();
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [bookings, setBookings] = useState<FacilityBooking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState<{ message: string; tone: "success" | "error" } | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editingFacility, setEditingFacility] = useState<Facility | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const canManage = user?.role === "admin";

  const loadData = useCallback(async () => {
    try {
      const [facilitiesResponse, bookingsResponse] = await Promise.all([
        apiRequest<{ facilities: Facility[] }>("/api/facilities"),
        apiRequest<{ bookings: FacilityBooking[] }>("/api/facilities/bookings"),
      ]);
      setFacilities(facilitiesResponse.facilities ?? []);
      setBookings(bookingsResponse.bookings ?? []);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load facilities.");
    }
  }, []);

  const loadBookings = useCallback(async () => {
    try {
      const response = await apiRequest<{ bookings: FacilityBooking[] }>("/api/facilities/bookings");
      setBookings(response.bookings ?? []);
    } catch {
      // Keep existing bookings on transient refresh failure.
    }
  }, []);

  useEffect(() => {
    setLoading(true);
    void loadData().finally(() => setLoading(false));
  }, [loadData]);

  const handleRealtime = useCallback(
    (event: { type: string }) => {
      if (event.type === "facility.booking_updated") void loadBookings();
    },
    [loadBookings],
  );
  useRealtime(handleRealtime);

  async function toggleActive(facility: Facility) {
    if (!canManage) return;
    setBusyId(facility.id);
    try {
      const response = await apiRequest<{ facility: Facility }>(`/api/facilities/${facility.id}`, {
        method: "PATCH",
        body: { is_active: !facility.is_active },
      });
      setFacilities((current) => current.map((row) => (row.id === facility.id ? response.facility : row)));
      setToast({
        message: `${facility.name} marked ${response.facility.is_active ? "open" : "under maintenance"}.`,
        tone: "success",
      });
    } catch (err) {
      setToast({ message: err instanceof Error ? err.message : "Unable to update facility.", tone: "error" });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="flex flex-col gap-7">
      <PageHeader
        title="Facilities & Bookings"
        actions={
          <>
            <button type="button" className={secondaryButtonClass} onClick={() => void loadData()}>
              <span className="material-symbols-outlined text-[18px]">refresh</span>
              Refresh
            </button>
            {canManage ? (
              <button type="button" className={primaryButtonClass} onClick={() => setModalOpen(true)}>
                <span className="material-symbols-outlined text-[18px]">add</span>
                Add Facility
              </button>
            ) : null}
          </>
        }
      />

      {error ? <ErrorBanner message={error} /> : null}

      {loading ? (
        <LoadingBlock label="Loading facilities…" />
      ) : (
        <>
          <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3" aria-label="Facilities">
            {facilities.length === 0 ? (
              <div className="md:col-span-2 xl:col-span-3">
                <EmptyState icon="spa" title="No facilities configured" hint="Add a shared space to open guest bookings." />
              </div>
            ) : (
              facilities.map((facility) => (
                <article
                  key={facility.id}
                  className="flex flex-col justify-between gap-4 rounded-lg border border-antique-brass/60 bg-surface-container-lowest p-5 shadow-sm"
                >
                  <div className="flex flex-col gap-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-sm bg-surface-container text-space-cadet">
                          <span className="material-symbols-outlined text-[24px]">spa</span>
                        </div>
                        <div>
                          <h2 className="font-display text-xl font-bold leading-tight text-oxford-blue">
                            {facility.name}
                          </h2>
                          <p className="mt-0.5 text-xs text-on-surface-variant">
                            Up to {facility.capacity} guests · {facility.slot_duration_minutes} min slots
                          </p>
                        </div>
                      </div>
                      <Badge tone={facility.is_active ? "success" : "warning"}>
                        {facility.is_active ? "Open" : "Maintenance"}
                      </Badge>
                    </div>

                    {facility.description ? (
                      <p className="text-sm text-on-surface-variant">{facility.description}</p>
                    ) : null}

                    <dl className="grid grid-cols-2 gap-3 rounded-sm bg-surface-container-low px-3 py-2.5 text-xs">
                      <div>
                        <dt className="text-[10px] uppercase tracking-wider text-on-surface-variant">Hours</dt>
                        <dd className="mt-0.5 font-bold text-on-surface">
                          {formatTime(facility.open_time)} – {formatTime(facility.close_time)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[10px] uppercase tracking-wider text-on-surface-variant">Price / Slot</dt>
                        <dd className="mt-0.5 font-bold text-on-surface">
                          {formatCurrency(facility.price_per_slot)}
                        </dd>
                      </div>
                    </dl>
                  </div>

                  {canManage ? (
                    <div className="flex items-center justify-between border-t border-outline-variant pt-3">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingFacility(facility);
                            setEditModalOpen(true);
                          }}
                          className="rounded-sm border border-outline px-3 py-1 text-xs font-bold text-on-surface transition-colors hover:bg-surface-container"
                        >
                          Edit
                        </button>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-on-surface-variant">
                          {facility.is_active ? "Open" : "Paused"}
                        </span>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={facility.is_active}
                          aria-label={`Toggle availability for ${facility.name}`}
                          disabled={busyId === facility.id}
                          onClick={() => void toggleActive(facility)}
                          className={`relative h-5 w-9 rounded-full transition-colors disabled:opacity-50 ${
                            facility.is_active ? "bg-success" : "bg-surface-variant"
                          }`}
                        >
                          <span
                            className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${
                              facility.is_active ? "left-[18px]" : "left-0.5"
                            }`}
                          />
                        </button>
                      </div>
                    </div>
                  ) : null}
                </article>
              ))
            )}
          </section>

          <section className="flex flex-col gap-3">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <h2 className="font-display text-2xl font-bold text-oxford-blue">Facility Bookings</h2>
              </div>
              <span className="text-xs text-on-surface-variant">{bookings.length} bookings</span>
            </div>

            {bookings.length === 0 ? (
              <EmptyState icon="event_available" title="No bookings yet" hint="Guest reservations will appear here in real time." />
            ) : (
              <div className="overflow-x-auto rounded-sm border border-outline-variant bg-surface-container-lowest">
                <table className="w-full min-w-[720px] text-left text-sm">
                  <thead className="bg-surface-container text-[11px] font-bold uppercase tracking-wider">
                    <tr>
                      <th className="px-4 py-3">Time Slot</th>
                      <th className="px-4 py-3">Facility</th>
                      <th className="px-4 py-3">Booked By</th>
                      <th className="px-4 py-3">QR Pass Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant/60">
                    {bookings.map((booking) => {
                      const passStatus = qrPassStatus(booking);
                      return (
                        <tr key={booking.id} className="hover:bg-surface-container-low">
                          <td className="px-4 py-3 text-xs font-bold text-oxford-blue">
                            {formatSlot(booking.slot_start, booking.slot_end)}
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-bold text-on-surface">{booking.facility_name}</p>
                            <p className="text-xs text-on-surface-variant">
                              {formatCurrency(booking.fee_amount)} · {booking.payment_status}
                            </p>
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-bold text-on-surface">{booking.guest_name}</p>
                            <p className="text-xs text-on-surface-variant">Room {booking.room_number}</p>
                          </td>
                          <td className="px-4 py-3">
                            <Badge tone={qrTone(passStatus)}>{passStatus}</Badge>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      {canManage ? (
        <>
          <FacilityModal
            open={modalOpen}
            onClose={() => setModalOpen(false)}
            onSaved={(message) => {
              setToast({ message, tone: "success" });
              void loadData();
            }}
          />
          <EditFacilityModal
            open={editModalOpen}
            facility={editingFacility}
            onClose={() => setEditModalOpen(false)}
            onSaved={(message) => {
              setToast({ message, tone: "success" });
              void loadData();
            }}
          />
        </>
      ) : null}
      {toast ? <Toast message={toast.message} tone={toast.tone} onClose={() => setToast(null)} /> : null}
    </div>
  );
}
