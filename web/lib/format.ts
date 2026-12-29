export function formatCurrency(amount: number, currency = "IDR") {
  const isIdr = currency.toUpperCase() === "IDR";
  return new Intl.NumberFormat(isIdr ? "id-ID" : "en-US", {
    style: "currency",
    currency: isIdr ? "IDR" : currency,
    currencyDisplay: "narrowSymbol",
    maximumFractionDigits: isIdr ? 0 : 2,
    minimumFractionDigits: isIdr ? 0 : 2,
  }).format(amount);
}

export function formatDateTime(value: string | null | undefined) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

export function formatDate(value: string | null | undefined) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function formatTime(value: string | null | undefined) {
  if (!value) return "—";
  const match = /^(\d{1,2}):(\d{2})/.exec(value);
  if (match) return `${match[1].padStart(2, "0")}:${match[2]}`;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

export function formatSlot(start: string | null, end: string | null) {
  if (!start || !end) return "—";
  const startDate = new Date(start);
  const endDate = new Date(end);
  if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) return "—";
  const day = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short" }).format(startDate);
  const time = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false });
  return `${day} · ${time.format(startDate)} – ${time.format(endDate)}`;
}

export function formatDuration(seconds: number) {
  const safe = Math.max(0, Math.floor(seconds));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  const mm = String(m).padStart(2, "0");
  const ss = String(s).padStart(2, "0");
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

export function toLocalDateTimeInput(date: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function roomTypeLabel(value: string) {
  return value
    .split("_")
    .filter(Boolean)
    .map((part) => part[0]?.toUpperCase() + part.slice(1))
    .join(" ");
}

export function normalizeRoomStatus(status: string) {
  return status === "VACANT" ? "AVAILABLE" : status.toUpperCase();
}

export function qrPassStatus(booking: { status: string; slot_end: string }) {
  if (booking.status === "USED") return "USED";
  if (booking.status === "CANCELLED") return "EXPIRED";
  if (Date.parse(booking.slot_end) < Date.now()) return "EXPIRED";
  return "VALID";
}

export function categoryLabel(category: string) {
  if (category === "beverage") return "Drinks";
  if (category === "food") return "Food";
  if (category === "amenities") return "Amenities";
  return category;
}
