"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { apiRequest } from "@/lib/api";
import { useAuth } from "@/components/auth-provider";
import type { Room, Stay } from "@/lib/types";
import { normalizeRoomStatus } from "@/lib/format";
import { useRealtime } from "@/hooks/use-realtime";
import { ErrorBanner, LoadingBlock, PageHeader, Toast, primaryButtonClass, secondaryButtonClass } from "@/components/ui";
import { RoomsTable } from "@/components/rooms-table";
import { RoomModal } from "@/components/modals/room-modal";

const STATUS_CARDS = [
  { status: "AVAILABLE", label: "Available", icon: "check_circle", tone: "text-success" },
  { status: "OCCUPIED", label: "Occupied", icon: "person", tone: "text-space-cadet" },
  { status: "CLEANING", label: "Cleaning", icon: "cleaning_services", tone: "text-warning" },
  { status: "MAINTENANCE", label: "Maintenance", icon: "build", tone: "text-error" },
];

export default function RoomsPage() {
  const { user } = useAuth();
  const [rooms, setRooms] = useState<Room[]>([]);
  const [stays, setStays] = useState<Stay[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState<{ message: string; tone: "success" | "error" } | null>(null);
  const [roomModalOpen, setRoomModalOpen] = useState(false);
  const [editingRoom, setEditingRoom] = useState<Room | null>(null);

  const canManage = user?.role === "admin";

  const loadData = useCallback(async () => {
    try {
      const [roomsResponse, staysResponse] = await Promise.all([
        apiRequest<{ rooms: Room[] }>("/api/rooms"),
        apiRequest<{ stays: Stay[] }>("/api/stays"),
      ]);
      setRooms(roomsResponse.rooms ?? []);
      setStays(staysResponse.stays ?? []);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load rooms.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleRealtime = useCallback(
    (event: { type: string }) => {
      if (event.type === "room.status_updated" || event.type === "order.status_updated") {
        void loadData();
      }
    },
    [loadData],
  );
  useRealtime(handleRealtime);

  const counts = useMemo(() => {
    const map: Record<string, number> = { AVAILABLE: 0, OCCUPIED: 0, CLEANING: 0, MAINTENANCE: 0 };
    rooms.forEach((room) => {
      const status = normalizeRoomStatus(room.status);
      map[status] = (map[status] ?? 0) + 1;
    });
    return map;
  }, [rooms]);

  async function changeStatus(room: Room, status: string) {
    try {
      await apiRequest(`/api/rooms/${room.id}/status`, {
        method: "PATCH",
        body: { status },
      });
      setToast({ message: `Room ${room.room_number} set to ${status.toLowerCase()}.`, tone: "success" });
      await loadData();
    } catch (err) {
      setToast({ message: err instanceof Error ? err.message : "Status update failed.", tone: "error" });
    }
  }

  return (
    <div className="flex flex-col gap-7">
      <PageHeader
        title="Rooms & Stays"
        actions={
          <>
            <button type="button" className={secondaryButtonClass} onClick={() => void loadData()}>
              <span className="material-symbols-outlined text-[18px]">refresh</span>
              Refresh
            </button>
            {canManage ? (
              <button
                type="button"
                className={primaryButtonClass}
                onClick={() => {
                  setEditingRoom(null);
                  setRoomModalOpen(true);
                }}
              >
                <span className="material-symbols-outlined text-[18px]">add</span>
                Add Room
              </button>
            ) : null}
          </>
        }
      />

      {error ? <ErrorBanner message={error} /> : null}

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Room status summary">
        {STATUS_CARDS.map((card) => (
          <div
            key={card.status}
            className="flex items-center justify-between rounded-lg border border-antique-brass/60 bg-surface-container-lowest px-4 py-4"
          >
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-on-surface-variant">
                {card.label}
              </p>
              <p className="mt-1 text-2xl font-bold text-oxford-blue">{counts[card.status] ?? 0}</p>
            </div>
            <span className={`material-symbols-outlined text-[26px] ${card.tone}`}>{card.icon}</span>
          </div>
        ))}
      </section>

      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-2xl font-bold text-oxford-blue">Room Inventory</h2>
          <span className="text-xs text-on-surface-variant">
            {stays.filter((stay) => stay.status === "ACTIVE").length} active stays
          </span>
        </div>
        {loading ? (
          <LoadingBlock label="Loading rooms…" />
        ) : (
          <RoomsTable
            rooms={rooms}
            activeStays={stays}
            onStatusChange={(room, status) => void changeStatus(room, status)}
            onEditRoom={
              canManage
                ? (room) => {
                    setEditingRoom(room);
                    setRoomModalOpen(true);
                  }
                : undefined
            }
          />
        )}
      </section>

      {canManage ? (
        <RoomModal
          open={roomModalOpen}
          room={editingRoom}
          onClose={() => setRoomModalOpen(false)}
          onSaved={(message) => {
            setToast({ message, tone: "success" });
            void loadData();
          }}
        />
      ) : null}
      {toast ? <Toast message={toast.message} tone={toast.tone} onClose={() => setToast(null)} /> : null}
    </div>
  );
}
