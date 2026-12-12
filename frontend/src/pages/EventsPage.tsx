import { CheckCircle2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, ApiError } from "../api/client";
import { BookModal } from "../components/BookModal";
import { EventCard } from "../components/EventCard";
import { SearchFilters } from "../components/SearchFilters";
import type { BookingItem, EventItem, EventSearchParams } from "../types";
import { formatPrice } from "../utils/format";

const EMPTY_FILTERS: EventSearchParams = {
  name: "",
  venue: "",
  category: "",
  date_from: "",
  date_to: "",
  min_price: "",
  max_price: "",
  include_past: false,
};

export function EventsPage() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [filters, setFilters] = useState<EventSearchParams>(EMPTY_FILTERS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);
  const [confirmation, setConfirmation] = useState<BookingItem | null>(null);

  const fetchEvents = useCallback(async (activeFilters: EventSearchParams) => {
    setLoading(true);
    setError(null);
    try {
      const hasSearchCriteria = Boolean(
        activeFilters.name?.trim() ||
          activeFilters.venue?.trim() ||
          activeFilters.category?.trim() ||
          activeFilters.date_from ||
          activeFilters.date_to ||
          activeFilters.min_price ||
          activeFilters.max_price
      );

      const data = hasSearchCriteria
        ? await api.searchEvents(activeFilters)
        : await api.listEvents(Boolean(activeFilters.include_past));
      setEvents(data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load events.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchEvents(filters);
    }, 180);
    return () => clearTimeout(timer);
  }, [filters, fetchEvents]);

  function handleBooked(booking: BookingItem) {
    setSelectedEvent(null);
    setConfirmation(booking);
    void fetchEvents(filters);
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900">
            {filters.include_past ? "All Events" : "Upcoming Events"}
          </h1>
          <p className="mt-1 text-sm text-stone-600">
            Filter by venue, category, date, or price and reserve seats instantly.
          </p>
        </div>
        <span className="text-sm font-medium tabular-nums text-stone-500">
          {loading ? "Loading..." : `${events.length} ${events.length === 1 ? "event" : "events"}`}
        </span>
      </div>

      {confirmation && (
        <div
          role="status"
          className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
            <span>
              Booked <strong>{confirmation.tickets}</strong>{" "}
              {confirmation.tickets === 1 ? "ticket" : "tickets"} for{" "}
              <strong>{confirmation.event?.name ?? `Event #${confirmation.event_id}`}</strong> (
              {formatPrice(confirmation.total_price)}).
            </span>
          </div>
          <div className="flex items-center gap-3">
            <Link to="/bookings" className="font-semibold underline underline-offset-2">
              View My Bookings
            </Link>
            <button
              type="button"
              onClick={() => setConfirmation(null)}
              className="text-xs text-emerald-700 hover:underline"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      <div className="mt-6">
        <SearchFilters
          filters={filters}
          onChange={setFilters}
          onReset={() => setFilters({ ...EMPTY_FILTERS, include_past: filters.include_past })}
        />
      </div>

      {error && (
        <p role="alert" className="mt-6 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </p>
      )}

      {!loading && !error && events.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-stone-300 bg-white px-6 py-12 text-center">
          <p className="text-base font-semibold text-stone-800">No events match your filters</p>
          <p className="mt-1 text-sm text-stone-500">
            Try clearing one or more filters or toggling past events.
          </p>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {events.map((evt) => (
            <EventCard key={evt.id} event={evt} onBookClick={setSelectedEvent} />
          ))}
        </div>
      )}

      {selectedEvent && (
        <BookModal
          event={selectedEvent}
          onClose={() => setSelectedEvent(null)}
          onBooked={handleBooked}
        />
      )}
    </main>
  );
}
