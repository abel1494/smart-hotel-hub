import type { Facility, Folio, MenuItem, Order } from "@/lib/types";

export type { Facility, Folio, MenuItem, Order };

export interface GuestSession {
  token: string;
  token_type: string;
  expires_at: string;
  stay_id: string;
  room_id: string;
  room_number: string;
}

export interface GuestMeResponse {
  stay_id: string;
  room_id: string;
  room_number: string;
  guest_name: string;
  guest_email: string;
  status: string;
  checked_in_at: string | null;
  expected_checkout_at: string;
  room_paid: boolean;
  expires_at?: string;
}

export interface CartItem {
  menu_item_id: string;
  name: string;
  unit_price: number;
  quantity: number;
  note: string;
}

export interface GuestFacilityBooking {
  id: string;
  facility_id: string;
  facility_name: string;
  slot_start: string;
  slot_end: string;
  qr_pass_token: string;
  status: string;
  checked_in_at: string | null;
  fee_amount: number;
  payment_status: string;
  payment_method: string | null;
  paid_at: string | null;
  created_at: string;
}
