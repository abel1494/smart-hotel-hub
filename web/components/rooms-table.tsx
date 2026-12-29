"use client";

import type { Room, Stay } from "@/lib/types";
import { formatCurrency, normalizeRoomStatus, roomTypeLabel } from "@/lib/format";
import { Badge, EmptyState } from "@/components/ui";

const ROOM_STATUSES = ["AVAILABLE", "OCCUPIED", "CLEANING", "MAINTENANCE"];

function statusTone(status: string): "success" | "dark" | "warning" | "error" | "neutral" {
  const normalized = normalizeRoomStatus(status);
  if (normalized === "AVAILABLE") return "success";
  if (normalized === "OCCUPIED") return "dark";
  if (normalized === "CLEANING") return "warning";
  if (normalized === "MAINTENANCE") return "error";
  return "neutral";
}

export function RoomStatusBadge({ status }: { status: string }) {
  const normalized = normalizeRoomStatus(status);
  return <Badge tone={statusTone(status)}>{normalized}</Badge>;
}

export function RoomsTable({
  rooms,
  activeStays,
  onCheckIn,
  onCheckOut,
  onStatusChange,
  onEditRoom,
  showQuickActions = false,
}: {
  rooms: Room[];
  activeStays: Stay[];
  onCheckIn?: (room: Room) => void;
  onCheckOut?: (stay: Stay) => void;
  onStatusChange?: (room: Room, status: string) => void;
  onEditRoom?: (room: Room) => void;
  showQuickActions?: boolean;
}) {
  if (rooms.length === 0) {
    return <EmptyState icon="king_bed" title="No rooms found" hint="Add rooms from the backend or seed data." />;
  }

  const stayByRoom = new Map(activeStays.filter((stay) => stay.status === "ACTIVE").map((stay) => [stay.room_id, stay]));

  return (
    <div className="overflow-x-auto rounded-sm border border-outline-variant bg-surface-container-lowest">
      <table className="w-full min-w-[760px] text-left text-sm">
        <thead className="bg-surface-container text-[11px] font-bold uppercase tracking-wider text-on-surface">
          <tr>
            <th className="px-4 py-3">Room</th>
            <th className="px-4 py-3">Type &amp; Floor</th>
            <th className="px-4 py-3">Guest / Stay</th>
            <th className="px-4 py-3">Status</th>
            <th className="px-4 py-3">Rate / Night</th>
            <th className="px-4 py-3 text-right">Action</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-outline-variant/60">
          {rooms.map((room) => {
            const stay = stayByRoom.get(room.id);
            const normalized = normalizeRoomStatus(room.status);
            const canCheckIn = !stay && (normalized === "AVAILABLE" || normalized === "CLEANING");
            return (
              <tr key={room.id} className="align-middle hover:bg-surface-container-low">
                <td className="px-4 py-3">
                  <span className="text-base font-bold text-oxford-blue">{room.room_number}</span>
                </td>
                <td className="px-4 py-3">
                  <p className="font-semibold text-on-surface">{roomTypeLabel(room.room_type)}</p>
                  <p className="text-xs text-on-surface-variant">Floor {room.floor}</p>
                </td>
                <td className="px-4 py-3">
                  {stay ? (
                    <>
                      <p className="font-semibold text-on-surface">{stay.guest_name}</p>
                      <p className="text-xs text-on-surface-variant">
                        Until {new Date(stay.expected_checkout_at).toLocaleDateString("en-GB", { day: "2-digit", month: "short" })}
                        {" · "}
                        {stay.room_paid ? "Room prepaid" : "Room unpaid"}
                      </p>
                    </>
                  ) : (
                    <span className="text-xs text-on-surface-variant">No active stay</span>
                  )}
                </td>
                <td className="px-4 py-3">
                  <RoomStatusBadge status={room.status} />
                </td>
                <td className="px-4 py-3 text-xs font-bold text-on-surface">
                  {formatCurrency(room.rate_per_night)}
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="flex items-center justify-end gap-2">
                    {showQuickActions ? (
                      <>
                        {stay && onCheckOut ? (
                          <button
                            type="button"
                            onClick={() => onCheckOut(stay)}
                            className="rounded-sm bg-primary px-3 py-1.5 text-xs font-bold text-on-primary transition-colors hover:bg-primary-dark"
                          >
                            Check-Out
                          </button>
                        ) : !stay && canCheckIn && onCheckIn ? (
                          <button
                            type="button"
                            onClick={() => onCheckIn(room)}
                            className="rounded-sm bg-primary px-3 py-1.5 text-xs font-bold text-on-primary transition-colors hover:bg-primary-dark"
                          >
                            Check-In
                          </button>
                        ) : (
                          <span className="text-xs text-on-surface-variant">—</span>
                        )}
                      </>
                    ) : (
                      <>
                        {onStatusChange ? (
                          <select
                            aria-label={`Set status for room ${room.room_number}`}
                            value={normalized}
                            onChange={(event) => onStatusChange(room, event.target.value)}
                            className="rounded-sm border border-outline bg-surface-container-lowest px-2 py-1 text-xs text-on-surface-variant focus:border-primary focus:outline-none"
                          >
                            {ROOM_STATUSES.map((status) => (
                              <option key={status} value={status}>
                                {status.charAt(0) + status.slice(1).toLowerCase()}
                              </option>
                            ))}
                          </select>
                        ) : null}
                        {onEditRoom ? (
                          <button
                            type="button"
                            title="Edit room"
                            aria-label="Edit room"
                            onClick={() => onEditRoom(room)}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-sm border border-outline bg-surface-container-lowest text-on-surface transition-colors hover:bg-surface-container"
                          >
                            <span className="material-symbols-outlined text-[16px]">edit</span>
                          </button>
                        ) : null}
                      </>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
