import { Calendar, CheckCircle2, Clock, MapPin, Ticket } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, ApiError } from "../api/client";
import type { BookingItem } from "../types";
import { formatEventDate, formatPrice, getCategoryStyles, isEventStarted } from "../utils/format";

export function MyBookingsPage() {
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [confirmingId, setConfirmingId] = useState<number | null>(null);
  const [cancellingId, setCancellingId] = useState<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.myBookings();
      setBookings(data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load your bookings.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBookings();
  }, [loadBookings]);

  async function handleConfirmCancel(booking: BookingItem) {
    setCancellingId(booking.id);
    setError(null);
    setNotice(null);
    try {
      const updated = await api.cancelBooking(booking.id);
      setBookings((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
      setConfirmingId(null);
      setNotice(
        `Cancelled ${booking.tickets} ${booking.tickets === 1 ? "ticket" : "tickets"} for ${
          booking.event?.name ?? `Event #${booking.event_id}`
        }. Seats have been returned to availability.`
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to cancel booking.");
    } finally {
      setCancellingId(null);
    }
  }

  const confirmedCount = bookings.filter((b) => b.status === "confirmed").length;
  const cancelledCount = bookings.filter((b) => b.status === "cancelled").length;

  return (
    <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900">My Bookings</h1>
          <p className="mt-1 text-sm text-stone-600">
            View ticket totals locked at booking time and cancel confirmed reservations before start.
          </p>
        </div>

        {!loading && bookings.length > 0 && (
          <div className="flex items-center gap-2 text-xs font-medium">
            <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-emerald-800">
              {confirmedCount} confirmed
            </span>
            <span className="rounded-full border border-stone-200 bg-stone-100 px-2.5 py-1 text-stone-600">
              {cancelledCount} cancelled
            </span>
          </div>
        )}
      </div>

      {notice && (
        <div
          role="status"
          className="mt-5 flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
        >
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
            {notice}
          </span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-xs font-medium text-emerald-800 hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <p role="alert" className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </p>
      )}

      {loading ? (
        <p className="mt-8 text-sm text-stone-500">Loading your bookings...</p>
      ) : bookings.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-stone-300 bg-white px-6 py-12 text-center">
          <Ticket className="mx-auto h-8 w-8 text-stone-300" />
          <p className="mt-3 text-base font-semibold text-stone-800">No bookings yet</p>
          <p className="mt-1 text-sm text-stone-500">
            Browse upcoming events to reserve your first seats.
          </p>
          <Link
            to="/"
            className="mt-4 inline-block rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800"
          >
            Explore Events
          </Link>
        </div>
      ) : (
        <div className="mt-6 space-y-4">
          {bookings.map((booking) => {
            const eventStarted = booking.event ? isEventStarted(booking.event.date_time) : true;
            const canCancel = booking.status === "confirmed" && !eventStarted;
            const isConfirming = confirmingId === booking.id;
            const isCancelling = cancellingId === booking.id;

            return (
              <article
                key={booking.id}
                className="rounded-xl border border-stone-200/90 bg-white p-5 shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${
                          booking.status === "confirmed"
                            ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                            : "border-stone-200 bg-stone-100 text-stone-600"
                        }`}
                      >
                        {booking.status}
                      </span>
                      {booking.event && (
                        <>
                          <span
                            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${getCategoryStyles(
                              booking.event.category
                            )}`}
                          >
                            {booking.event.category}
                          </span>
                          <span className="font-mono text-xs text-stone-400">
                            {booking.event.event_code}
                          </span>
                        </>
                      )}
                    </div>

                    <h2 className="text-lg font-semibold text-stone-900">
                      {booking.event?.name ?? `Event #${booking.event_id}`}
                    </h2>

                    {booking.event && (
                      <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-stone-600">
                        <span className="inline-flex items-center gap-1.5">
                          <MapPin className="h-4 w-4 text-stone-400" />
                          {booking.event.venue}
                        </span>
                        <span className="inline-flex items-center gap-1.5 tabular-nums">
                          <Calendar className="h-4 w-4 text-stone-400" />
                          {formatEventDate(booking.event.date_time)}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="text-left sm:text-right">
                    <span className="block text-xs text-stone-500">Total paid</span>
                    <span className="text-xl font-bold tabular-nums text-stone-900">
                      {formatPrice(booking.total_price)}
                    </span>
                    <span className="block text-xs text-stone-500 tabular-nums">
                      {booking.tickets} {booking.tickets === 1 ? "ticket" : "tickets"}
                    </span>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-stone-100 pt-3.5 text-xs text-stone-500">
                  <span className="inline-flex items-center gap-1.5 tabular-nums">
                    <Clock className="h-3.5 w-3.5 text-stone-400" />
                    Booked on {formatEventDate(booking.booked_at)}
                  </span>

                  <div className="flex items-center gap-2">
                    {canCancel ? (
                      isConfirming ? (
                        <>
                          <span className="text-xs font-medium text-stone-700">Cancel tickets?</span>
                          <button
                            type="button"
                            disabled={isCancelling}
                            onClick={() => handleConfirmCancel(booking)}
                            className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
                          >
                            {isCancelling ? "Cancelling..." : "Yes, cancel"}
                          </button>
                          <button
                            type="button"
                            disabled={isCancelling}
                            onClick={() => setConfirmingId(null)}
                            className="rounded-lg border border-stone-200 px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-100"
                          >
                            Keep
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmingId(booking.id)}
                          className="rounded-lg border border-rose-200 bg-rose-50/70 px-3 py-1.5 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100"
                        >
                          Cancel Booking
                        </button>
                      )
                    ) : booking.status === "confirmed" && eventStarted ? (
                      <span className="text-xs text-stone-400">Event already started</span>
                    ) : null}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
