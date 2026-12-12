import type {
  AuthResponse,
  BookingItem,
  EventItem,
  EventPayload,
  EventSearchParams,
  User,
  UserRole,
} from "../types";

const API_BASE = (import.meta.env.VITE_API_URL || "http://localhost:8000").replace(/\/$/, "");
const TOKEN_KEY = "stagepass_jwt_token";

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

function extractErrorMessage(body: unknown, fallback: string): string {
  if (!body || typeof body !== "object") return fallback;
  const detail = (body as { detail?: unknown }).detail;
  if (typeof detail === "string" && detail.trim()) return detail;
  if (Array.isArray(detail) && detail.length > 0) {
    const first = detail[0] as { msg?: string; loc?: unknown[] };
    if (first?.msg) {
      const field = Array.isArray(first.loc) ? first.loc[first.loc.length - 1] : null;
      return field ? `${String(field)}: ${first.msg}` : first.msg;
    }
  }
  return fallback;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(init.headers);
  if (!headers.has("Content-Type") && init.body) {
    headers.set("Content-Type", "application/json");
  }
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers,
  });

  if (response.status === 204) {
    return undefined as T;
  }

  const text = await response.text();
  const parsed = text ? JSON.parse(text) : null;

  if (!response.ok) {
    throw new ApiError(
      extractErrorMessage(parsed, `Request failed (${response.status})`),
      response.status
    );
  }

  return parsed as T;
}

export const api = {
  register(payload: { name: string; email: string; password: string; role?: UserRole }) {
    return request<AuthResponse>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  login(payload: { email: string; password: string }) {
    return request<AuthResponse>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  me() {
    return request<User>("/api/auth/me");
  },

  listEvents(includePast = false) {
    const query = includePast ? "?include_past=true" : "";
    return request<EventItem[]>(`/api/events${query}`);
  },

  searchEvents(params: EventSearchParams) {
    const qs = new URLSearchParams();
    if (params.name?.trim()) qs.set("name", params.name.trim());
    if (params.venue?.trim()) qs.set("venue", params.venue.trim());
    if (params.category?.trim()) qs.set("category", params.category.trim());
    if (params.date_from) qs.set("date_from", params.date_from);
    if (params.date_to) qs.set("date_to", params.date_to);
    if (params.min_price !== undefined && params.min_price !== "") {
      qs.set("min_price", params.min_price);
    }
    if (params.max_price !== undefined && params.max_price !== "") {
      qs.set("max_price", params.max_price);
    }
    if (params.include_past) qs.set("include_past", "true");
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return request<EventItem[]>(`/api/events/search${suffix}`);
  },

  createEvent(payload: EventPayload) {
    return request<EventItem>("/api/events", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  updateEvent(eventId: number, payload: Partial<EventPayload>) {
    return request<EventItem>(`/api/events/${eventId}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },

  deleteEvent(eventId: number) {
    return request<void>(`/api/events/${eventId}`, {
      method: "DELETE",
    });
  },

  addSeats(eventId: number, seats: number) {
    return request<EventItem>(`/api/events/${eventId}/add-seats`, {
      method: "POST",
      body: JSON.stringify({ seats }),
    });
  },

  bookTickets(eventId: number, tickets: number) {
    return request<BookingItem>(`/api/events/${eventId}/book`, {
      method: "POST",
      body: JSON.stringify({ tickets }),
    });
  },

  myBookings() {
    return request<BookingItem[]>("/api/bookings/me");
  },

  cancelBooking(bookingId: number) {
    return request<BookingItem>(`/api/bookings/${bookingId}/cancel`, {
      method: "POST",
    });
  },
};
