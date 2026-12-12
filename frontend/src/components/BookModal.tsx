import { Minus, Plus, X } from "lucide-react";
import { useState, type FormEvent } from "react";
import { api, ApiError } from "../api/client";
import type { BookingItem, EventItem } from "../types";
import { formatEventDate, formatPrice } from "../utils/format";

interface BookModalProps {
  event: EventItem;
  onClose: () => void;
  onBooked: (booking: BookingItem) => void;
}

export function BookModal({ event, onClose, onBooked }: BookModalProps) {
  const [tickets, setTickets] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const maxTickets = Math.max(1, event.seats_available);
  const totalPrice = Number((event.ticket_price * tickets).toFixed(2));

  function updateCount(next: number) {
    if (Number.isNaN(next)) return;
    setTickets(Math.min(maxTickets, Math.max(1, Math.trunc(next))));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const booking = await api.bookTickets(event.id, tickets);
      onBooked(booking);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not complete booking.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/45 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="book-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="font-mono text-xs text-stone-400">{event.event_code}</p>
            <h2 id="book-modal-title" className="mt-0.5 text-lg font-bold text-stone-900">
              Book Tickets
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close booking dialog"
            className="rounded-lg p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 rounded-xl border border-stone-100 bg-stone-50 p-3.5 text-sm">
          <p className="font-semibold text-stone-900">{event.name}</p>
          <p className="mt-1 text-stone-600">{event.venue}</p>
          <p className="mt-0.5 text-xs text-stone-500">{formatEventDate(event.date_time)}</p>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <label htmlFor="ticket-count" className="block text-sm font-medium text-stone-800">
                Number of tickets
              </label>
              <span className="text-xs text-stone-500">
                {event.seats_available} available · {formatPrice(event.ticket_price)} each
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Decrease tickets"
                onClick={() => updateCount(tickets - 1)}
                disabled={tickets <= 1 || submitting}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-stone-200 text-stone-700 hover:bg-stone-100 disabled:opacity-40"
              >
                <Minus className="h-4 w-4" />
              </button>
              <input
                id="ticket-count"
                type="number"
                min={1}
                max={maxTickets}
                step={1}
                value={tickets}
                onChange={(e) => updateCount(Number(e.target.value))}
                className="w-16 rounded-lg border border-stone-200 py-1.5 text-center text-sm font-semibold tabular-nums text-stone-900 focus:border-teal-600 focus:outline-none"
              />
              <button
                type="button"
                aria-label="Increase tickets"
                onClick={() => updateCount(tickets + 1)}
                disabled={tickets >= maxTickets || submitting}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-stone-200 text-stone-700 hover:bg-stone-100 disabled:opacity-40"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-stone-200/80 bg-stone-50/70 px-4 py-3">
            <div>
              <span className="text-sm font-medium text-stone-700">Total due</span>
              <span className="block text-xs text-stone-500">Locked in at current ticket price</span>
            </div>
            <span className="text-xl font-bold tabular-nums text-stone-900">
              {formatPrice(totalPrice)}
            </span>
          </div>

          {error && (
            <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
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
              {submitting ? "Confirming..." : `Confirm ${tickets} ${tickets === 1 ? "Ticket" : "Tickets"}`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
