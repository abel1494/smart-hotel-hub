"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { apiRequest } from "@/lib/api";
import type { Order, Room, Stay } from "@/lib/types";
import { normalizeRoomStatus } from "@/lib/format";
import { useRealtime } from "@/hooks/use-realtime";
import {
  ErrorBanner,
  LoadingBlock,
  PageHeader,
  Toast,
  secondaryButtonClass,
} from "@/components/ui";
import { RoomsTable } from "@/components/rooms-table";
import { CheckInModal } from "@/components/modals/check-in-modal";
import { CheckoutModal } from "@/components/modals/checkout-modal";

const ACTIVE_ORDER_STATUSES = new Set(["PENDING", "COOKING", "READY", "ON_THE_WAY"]);

interface FacilitySummaryItem {
  id: string;
  name: string;
  capacity: number;
  bookedCount: number;
  isActive: boolean;
}

export default function OverviewPage() {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [stays, setStays] = useState<Stay[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [facilitiesSummary, setFacilitiesSummary] = useState<FacilitySummaryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState<{ message: string; tone: "success" | "error" } | null>(null);
  const [checkInRoom, setCheckInRoom] = useState<Room | null>(null);
  const [checkInOpen, setCheckInOpen] = useState(false);
  const [checkOutStay, setCheckOutStay] = useState<Stay | null>(null);
  const [checkOutOpen, setCheckOutOpen] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [roomsResponse, staysResponse, ordersResponse, facilitiesResponse, bookingsResponse] = await Promise.all([
        apiRequest<{ rooms: Room[] }>("/api/rooms"),
        apiRequest<{ stays: Stay[] }>("/api/stays"),
        apiRequest<{ orders: Order[] }>("/api/orders"),
        apiRequest<{ facilities: { id: string; name: string; capacity: number; is_active: boolean }[] }>("/api/facilities"),
        apiRequest<{ bookings: { facility_id: string; status: string }[] }>("/api/facilities/bookings"),
      ]);

      const facilities = facilitiesResponse.facilities ?? [];
      const bookings = bookingsResponse.bookings ?? [];

      const activeBookingsMap = new Map<string, number>();
      bookings.forEach((b) => {
        if (b.status === "BOOKED" || b.status === "CHECKED_IN") {
          activeBookingsMap.set(b.facility_id, (activeBookingsMap.get(b.facility_id) ?? 0) + 1);
        }
      });

      const summary = facilities.map((f) => ({
        id: f.id,
        name: f.name,
        capacity: f.capacity,
        bookedCount: activeBookingsMap.get(f.id) ?? 0,
        isActive: f.is_active,
      }));

      setRooms(roomsResponse.rooms ?? []);
      setStays(staysResponse.stays ?? []);
      setOrders(ordersResponse.orders ?? []);
      setFacilitiesSummary(summary);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load overview.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleRealtime = useCallback(
    (event: { type: string }) => {
      if (
        event.type === "room.status_updated" ||
        event.type === "order.created" ||
        event.type === "order.status_updated" ||
        event.type === "facility.booking_updated"
      ) {
        void loadData();
      }
    },
    [loadData],
  );
  useRealtime(handleRealtime);

  const metrics = useMemo(() => {
    const occupied = rooms.filter((room) => normalizeRoomStatus(room.status) === "OCCUPIED").length;
    const activeOrders = orders.filter((order) => ACTIVE_ORDER_STATUSES.has(order.status));
    
    const openFacilities = facilitiesSummary.filter((f) => f.isActive);
    const totalBooked = openFacilities.reduce((sum, f) => sum + f.bookedCount, 0);
    const totalCapacity = openFacilities.reduce((sum, f) => sum + f.capacity, 0);

    return {
      totalRooms: rooms.length,
      occupied,
      activeOrders: activeOrders.length,
      totalBooked,
      totalCapacity,
      openFacilities,
    };
  }, [rooms, orders, facilitiesSummary]);

  function openCheckIn(room: Room) {
    setCheckInRoom(room);
    setCheckInOpen(true);
  }

  function openCheckOut(stay: Stay) {
    setCheckOutStay(stay);
    setCheckOutOpen(true);
  }

  return (
    <div className="flex flex-col gap-7">
      <PageHeader
        title="Overview"
        actions={
          <button type="button" className={secondaryButtonClass} onClick={() => void loadData()}>
            <span className="material-symbols-outlined text-[18px]">refresh</span>
            Refresh
          </button>
        }
      />

      {error ? <ErrorBanner message={error} /> : null}

      <section className="grid gap-4 md:grid-cols-3" aria-label="Key metrics">
        <div className="rounded-lg border border-antique-brass/60 bg-surface-container-lowest p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-on-surface-variant">
              Occupied Rooms
            </p>
            <span className="material-symbols-outlined text-[22px] text-space-cadet">king_bed</span>
          </div>
          <p className="mt-3 text-4xl font-bold text-oxford-blue">
            {metrics.occupied} / {metrics.totalRooms}
          </p>
        </div>

        <div className="rounded-lg border border-antique-brass/60 bg-surface-container-lowest p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-on-surface-variant">
              Active Orders
            </p>
            <span className="material-symbols-outlined text-[22px] text-space-cadet">restaurant_menu</span>
          </div>
          <p className="mt-3 text-4xl font-bold text-oxford-blue">{metrics.activeOrders}</p>
        </div>

        <div className="rounded-lg border border-antique-brass/60 bg-surface-container-lowest p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-on-surface-variant">
              Facility Bookings
            </p>
            <span className="material-symbols-outlined text-[22px] text-space-cadet">spa</span>
          </div>
          <p className="mt-3 text-4xl font-bold text-oxford-blue">
            {metrics.totalBooked} / {metrics.totalCapacity}
          </p>
          <div className="mt-3 flex flex-col gap-1 border-t border-outline-variant pt-2">
            {metrics.openFacilities.length === 0 ? (
              <p className="text-xs text-on-surface-variant italic">No open facilities</p>
            ) : (
              metrics.openFacilities.map((f) => {
                const isFull = f.bookedCount >= f.capacity;
                return (
                  <div key={f.id} className="flex items-center justify-between text-xs">
                    <span className="text-on-surface-variant">{f.name}</span>
                    <span className={`font-bold ${isFull ? "text-error" : "text-on-surface"}`}>
                      {f.bookedCount}/{f.capacity}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </section>

      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="font-display text-2xl font-bold text-oxford-blue">Rooms &amp; Quick Actions</h2>
          </div>
          <span className="text-xs text-on-surface-variant">{rooms.length} rooms · {stays.length} active stays</span>
        </div>

        {loading ? (
          <LoadingBlock label="Loading rooms and stays…" />
        ) : (
          <RoomsTable
            rooms={rooms}
            activeStays={stays}
            onCheckIn={openCheckIn}
            onCheckOut={openCheckOut}
            showQuickActions
          />
        )}
      </section>

      <CheckInModal
        open={checkInOpen}
        rooms={rooms}
        initialRoom={checkInRoom}
        onClose={() => setCheckInOpen(false)}
        onSuccess={(message) => {
          setToast({ message, tone: "success" });
          void loadData();
        }}
      />
      <CheckoutModal
        open={checkOutOpen}
        stay={checkOutStay}
        onClose={() => setCheckOutOpen(false)}
        onSuccess={(message) => {
          setToast({ message, tone: "success" });
          void loadData();
        }}
      />
      {toast ? <Toast message={toast.message} tone={toast.tone} onClose={() => setToast(null)} /> : null}
    </div>
  );
}
