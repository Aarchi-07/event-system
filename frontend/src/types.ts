export type UserRole = "user" | "admin";

export interface User {
  id: number;
  name: string;
  email: string;
  role: UserRole;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export interface EventItem {
  id: number;
  event_code: string;
  name: string;
  venue: string;
  category: string;
  date_time: string;
  ticket_price: number;
  seats_available: number;
}

export interface EventSearchParams {
  name?: string;
  venue?: string;
  category?: string;
  date_from?: string;
  date_to?: string;
  min_price?: string;
  max_price?: string;
  include_past?: boolean;
}

export interface EventPayload {
  event_code: string;
  name: string;
  venue: string;
  category: string;
  date_time: string;
  ticket_price: number;
  seats_available: number;
}

export interface BookingEventSummary {
  id: number;
  event_code: string;
  name: string;
  venue: string;
  category: string;
  date_time: string;
  ticket_price: number;
}

export interface BookingItem {
  id: number;
  user_id: number;
  event_id: number;
  tickets: number;
  total_price: number;
  booked_at: string;
  status: "confirmed" | "cancelled";
  event: BookingEventSummary | null;
}
