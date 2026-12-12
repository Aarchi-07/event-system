import { X } from "lucide-react";
import { useState, type FormEvent } from "react";
import { api, ApiError } from "../api/client";
import type { EventItem, EventPayload } from "../types";
import { toDateTimeLocalValue } from "../utils/format";

interface EventFormModalProps {
  initialEvent: EventItem | null;
  onClose: () => void;
  onSaved: (saved: EventItem) => void;
}

const CATEGORIES = ["concert", "conference", "sports", "theatre"];

function defaultFutureDateTime(): string {
  const d = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  d.setMinutes(0, 0, 0);
  return toDateTimeLocalValue(d.toISOString());
}

export function EventFormModal({ initialEvent, onClose, onSaved }: EventFormModalProps) {
  const isEditing = initialEvent !== null;

  const [eventCode, setEventCode] = useState(initialEvent?.event_code ?? "");
  const [name, setName] = useState(initialEvent?.name ?? "");
  const [venue, setVenue] = useState(initialEvent?.venue ?? "");
  const [category, setCategory] = useState(initialEvent?.category ?? "concert");
  const [dateTime, setDateTime] = useState(
    initialEvent ? toDateTimeLocalValue(initialEvent.date_time) : defaultFutureDateTime()
  );
  const [ticketPrice, setTicketPrice] = useState(
    initialEvent ? String(initialEvent.ticket_price) : "50"
  );
  const [seatsAvailable, setSeatsAvailable] = useState(
    initialEvent ? String(initialEvent.seats_available) : "100"
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    const parsedDate = new Date(dateTime);
    if (Number.isNaN(parsedDate.getTime())) {
      setError("Please select a valid date and time.");
      return;
    }

    const parsedPrice = Number(ticketPrice);
    const parsedSeats = Number(seatsAvailable);
    if (Number.isNaN(parsedPrice) || parsedPrice < 0) {
      setError("Ticket price must be 0 or greater.");
      return;
    }
    if (!Number.isInteger(parsedSeats) || parsedSeats < 0) {
      setError("Available seats must be a whole number of 0 or greater.");
      return;
    }

    const payload: EventPayload = {
      event_code: eventCode.trim(),
      name: name.trim(),
      venue: venue.trim(),
      category,
      date_time: parsedDate.toISOString(),
      ticket_price: parsedPrice,
      seats_available: parsedSeats,
    };

    setSubmitting(true);
    try {
      const saved = isEditing
        ? await api.updateEvent(initialEvent.id, payload)
        : await api.createEvent(payload);
      onSaved(saved);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not save event.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/45 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="event-form-title"
    >
      <div className="w-full max-w-lg rounded-2xl border border-stone-200 bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between">
          <h2 id="event-form-title" className="text-lg font-bold text-stone-900">
            {isEditing ? "Edit Event" : "Create New Event"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close event form"
            className="rounded-lg p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="ev-code" className="mb-1 block text-xs font-medium text-stone-700">
                Event code (unique)
              </label>
              <input
                id="ev-code"
                type="text"
                required
                placeholder="CONF-2027-01"
                value={eventCode}
                onChange={(e) => setEventCode(e.target.value)}
                className="w-full rounded-lg border border-stone-200 px-3 py-2 font-mono text-sm text-stone-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
              />
            </div>

            <div>
              <label htmlFor="ev-category" className="mb-1 block text-xs font-medium text-stone-700">
                Category
              </label>
              <select
                id="ev-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-lg border border-stone-200 bg-white px-3 py-2 text-sm text-stone-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c.charAt(0).toUpperCase() + c.slice(1)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="ev-name" className="mb-1 block text-xs font-medium text-stone-700">
              Event name
            </label>
            <input
              id="ev-name"
              type="text"
              required
              placeholder="Indie Acoustic Night"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-stone-200 px-3 py-2 text-sm text-stone-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
            />
          </div>

          <div>
            <label htmlFor="ev-venue" className="mb-1 block text-xs font-medium text-stone-700">
              Venue
            </label>
            <input
              id="ev-venue"
              type="text"
              required
              placeholder="Tata Theatre, Mumbai"
              value={venue}
              onChange={(e) => setVenue(e.target.value)}
              className="w-full rounded-lg border border-stone-200 px-3 py-2 text-sm text-stone-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-1">
              <label htmlFor="ev-price" className="mb-1 block text-xs font-medium text-stone-700">
                Ticket price ($)
              </label>
              <input
                id="ev-price"
                type="number"
                min="0"
                step="0.01"
                required
                value={ticketPrice}
                onChange={(e) => setTicketPrice(e.target.value)}
                className="w-full rounded-lg border border-stone-200 px-3 py-2 text-sm tabular-nums text-stone-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
              />
            </div>

            <div className="sm:col-span-1">
              <label htmlFor="ev-seats" className="mb-1 block text-xs font-medium text-stone-700">
                Seats available
              </label>
              <input
                id="ev-seats"
                type="number"
                min="0"
                step="1"
                required
                value={seatsAvailable}
                onChange={(e) => setSeatsAvailable(e.target.value)}
                className="w-full rounded-lg border border-stone-200 px-3 py-2 text-sm tabular-nums text-stone-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
              />
            </div>

            <div className="sm:col-span-1">
              <label htmlFor="ev-datetime" className="mb-1 block text-xs font-medium text-stone-700">
                Date & time
              </label>
              <input
                id="ev-datetime"
                type="datetime-local"
                required
                value={dateTime}
                onChange={(e) => setDateTime(e.target.value)}
                className="w-full rounded-lg border border-stone-200 px-2.5 py-2 text-xs text-stone-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
              />
            </div>
          </div>

          {error && (
            <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-lg border border-stone-200 px-4 py-2 text-sm font-medium text-stone-700 hover:bg-stone-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
            >
              {submitting ? "Saving..." : isEditing ? "Save Changes" : "Create Event"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
