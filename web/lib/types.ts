export type StaffRole = "admin" | "front_office" | "kitchen" | "housekeeping" | "runner" | "facility_guard";

export interface StaffUser {
  id: string;
  name: string;
  email: string;
  role: StaffRole;
}

export interface LoginResponse {
  token: string;
  token_type: string;
  expires_at: string;
  user: StaffUser;
}

export interface AuthSession {
  token: string;
  expires_at: string;
  user: StaffUser;
}

export interface Room {
  id: string;
  room_number: string;
  floor: number;
  room_type: string;
  status: string;
  rate_per_night: number;
  created_at?: string;
}

export interface Stay {
  id: string;
  room_id: string;
  guest_name: string;
  guest_email: string;
  status: string;
  checked_in_at: string;
  expected_checkout_at: string;
  room_paid: boolean;
  created_at?: string;
  room_number: string;
  floor: number;
  room_type: string;
  room_status: string;
  room_rate_per_night: number;
}

export interface MenuItem {
  id: string;
  name: string;
  description: string;
  category: "food" | "beverage" | "amenities";
  price: number;
  is_available: boolean;
  image_url: string;
  created_at?: string;
}

export interface OrderItem {
  id: string;
  menu_item_id: string | null;
  name: string;
  quantity: number;
  unit_price: number;
  subtotal: number;
}

export interface Order {
  id: string;
  stay_id: string;
  room_id: string;
  room_number: string;
  guest_name: string;
  type: "food" | "housekeeping";
  status: string;
  note: string;
  total_amount: number;
  payment_status: string;
  payment_method: string;
  paid_at: string | null;
  created_at: string;
  updated_at: string;
  items: OrderItem[];
}

export interface Facility {
  id: string;
  name: string;
  description: string;
  capacity: number;
  price_per_slot: number;
  open_time: string;
  close_time: string;
  slot_duration_minutes: number;
  is_active: boolean;
  created_at?: string;
}

export interface FacilityBooking {
  id: string;
  facility_id: string;
  facility_name: string;
  stay_id: string;
  guest_name: string;
  room_number: string;
  slot_start: string;
  slot_end: string;
  qr_pass_token: string;
  status: string;
  checked_in_at: string | null;
  fee_amount: number;
  payment_status: string;
  payment_method: string;
  paid_at: string | null;
  created_at: string;
}

export interface FolioOrder {
  id: string;
  type: string;
  status: string;
  note: string;
  total_amount: number;
  payment_status: string;
  payment_method: string | null;
  paid_at: string | null;
  created_at: string | null;
  items: OrderItem[];
}

export interface FolioBooking {
  id: string;
  facility_id: string;
  facility_name: string;
  qr_pass_token: string;
  status: string;
  slot_start: string | null;
  slot_end: string | null;
  checked_in_at: string | null;
  fee_amount: number;
  payment_status: string;
  payment_method: string | null;
  paid_at: string | null;
}

export interface Folio {
  stay_id: string;
  room_id: string;
  room_number: string;
  guest_name: string;
  room_paid: boolean;
  room: {
    rate_per_night: number;
    nights: number;
    total: number;
    status: string;
    due: number;
  };
  orders: FolioOrder[];
  facility_bookings: FolioBooking[];
  subtotal_orders: number;
  subtotal_facilities: number;
  outstanding_balance: number;
  currency: string;
}

export interface RealtimeEvent {
  id?: string;
  type: string;
  occurred_at?: string;
  stay_id?: string;
  room_id?: string;
  status?: string;
  data?: Record<string, unknown>;
}
