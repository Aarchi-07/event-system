import { Calendar, MapPin, Users } from "lucide-react";
import type { EventItem } from "../types";
import { formatEventDate, formatPrice, getCategoryStyles, isEventStarted } from "../utils/format";

interface EventCardProps {
  event: EventItem;
  onBookClick: (event: EventItem) => void;
}

export function EventCard({ event, onBookClick }: EventCardProps) {
  const started = isEventStarted(event.date_time);
  const soldOut = event.seats_available === 0;
  const bookDisabled = started || soldOut;

  let buttonLabel = "Book Tickets";
  if (started) {
    buttonLabel = "Event Started";
  } else if (soldOut) {
    buttonLabel = "Sold Out";
  }

  return (
    <article className="flex flex-col justify-between rounded-xl border border-stone-200/90 bg-white p-5 transition-all hover:border-stone-300 hover:shadow-sm">
      <div>
        <div className="flex items-center justify-between gap-2">
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${getCategoryStyles(
              event.category
            )}`}
          >
            {event.category}
          </span>
          <span className="font-mono text-xs text-stone-400">{event.event_code}</span>
        </div>

        <h2 className="mt-3 text-lg font-semibold leading-snug text-stone-900">{event.name}</h2>

        <div className="mt-3 space-y-1.5 text-sm text-stone-600">
          <p className="flex items-start gap-2">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-stone-400" />
            <span>{event.venue}</span>
          </p>
          <p className="flex items-center gap-2">
            <Calendar className="h-4 w-4 shrink-0 text-stone-400" />
            <span className="tabular-nums">{formatEventDate(event.date_time)}</span>
          </p>
          <p className="flex items-center gap-2">
            <Users className="h-4 w-4 shrink-0 text-stone-400" />
            <span
              className={`tabular-nums font-medium ${
                started
                  ? "text-stone-400"
                  : soldOut
                  ? "text-amber-700"
                  : event.seats_available <= 10
                  ? "text-amber-700"
                  : "text-stone-700"
              }`}
            >
              {soldOut ? "0 seats remaining" : `${event.seats_available} seats available`}
            </span>
          </p>
        </div>
      </div>

      <div className="mt-5 flex items-center justify-between gap-3 border-t border-stone-100 pt-4">
        <div>
          <span className="block text-xs text-stone-500">Ticket price</span>
          <span className="text-lg font-bold tabular-nums text-stone-900">
            {formatPrice(event.ticket_price)}
          </span>
        </div>

        <button
          type="button"
          disabled={bookDisabled}
          onClick={() => onBookClick(event)}
          className={`rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
            bookDisabled
              ? "cursor-not-allowed border border-stone-200 bg-stone-100 text-stone-500"
              : "bg-teal-700 text-white hover:bg-teal-800 focus:outline-none focus:ring-2 focus:ring-teal-600/30"
          }`}
        >
          {buttonLabel}
        </button>
      </div>
    </article>
  );
}
