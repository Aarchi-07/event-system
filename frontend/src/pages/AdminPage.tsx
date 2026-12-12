import { CheckCircle2, Pencil, Plus, PlusCircle, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "../api/client";
import { EventFormModal } from "../components/EventFormModal";
import type { EventItem } from "../types";
import { formatEventDate, formatPrice, getCategoryStyles, isEventStarted } from "../utils/format";

export function AdminPage() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);
  const [addSeatsTargetId, setAddSeatsTargetId] = useState<number | null>(null);
  const [seatsInput, setSeatsInput] = useState("25");
  const [busyId, setBusyId] = useState<number | null>(null);

  const loadAllEvents = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.listEvents(true);
      setEvents(data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load events.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAllEvents();
  }, [loadAllEvents]);

  function openCreate() {
    setEditingEvent(null);
    setFormOpen(true);
  }

  function openEdit(event: EventItem) {
    setEditingEvent(event);
    setFormOpen(true);
  }

  function handleSaved(saved: EventItem) {
    setFormOpen(false);
    setEditingEvent(null);
    setNotice(
      editingEvent ? `Updated "${saved.name}" (${saved.event_code}).` : `Created "${saved.name}" (${saved.event_code}).`
    );
    void loadAllEvents();
  }

  async function handleDelete(event: EventItem) {
    setBusyId(event.id);
    setError(null);
    setNotice(null);
    try {
      await api.deleteEvent(event.id);
      setEvents((prev) => prev.filter((item) => item.id !== event.id));
      setDeleteConfirmId(null);
      setNotice(`Deleted "${event.name}" (${event.event_code}).`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not delete event.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleAddSeats(event: EventItem) {
    const seats = Number(seatsInput);
    if (!Number.isInteger(seats) || seats < 1) {
      setError("Please enter a whole number of at least 1 seat to add.");
      return;
    }

    setBusyId(event.id);
    setError(null);
    setNotice(null);
    try {
      const updated = await api.addSeats(event.id, seats);
      setEvents((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      setAddSeatsTargetId(null);
      setSeatsInput("25");
      setNotice(`Added ${seats} seats to "${updated.name}" (now ${updated.seats_available} available).`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not add seats.");
    } finally {
      setBusyId(null);
    }
  }

  const upcomingCount = events.filter((e) => !isEventStarted(e.date_time)).length;
  const soldOutCount = events.filter((e) => !isEventStarted(e.date_time) && e.seats_available === 0).length;
  const totalSeats = events.reduce((acc, e) => acc + e.seats_available, 0);

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900">Admin Event Console</h1>
          <p className="mt-1 text-sm text-stone-600">
            Create, edit, remove events, and replenish seat inventory in real time.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-teal-800"
        >
          <Plus className="h-4 w-4" />
          New Event
        </button>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-stone-200 bg-white p-4">
          <span className="text-xs font-medium text-stone-500">Total events</span>
          <p className="mt-1 text-2xl font-bold tabular-nums text-stone-900">{events.length}</p>
        </div>
        <div className="rounded-xl border border-stone-200 bg-white p-4">
          <span className="text-xs font-medium text-stone-500">Upcoming</span>
          <p className="mt-1 text-2xl font-bold tabular-nums text-teal-800">{upcomingCount}</p>
        </div>
        <div className="rounded-xl border border-stone-200 bg-white p-4">
          <span className="text-xs font-medium text-stone-500">Sold out</span>
          <p className="mt-1 text-2xl font-bold tabular-nums text-amber-700">{soldOutCount}</p>
        </div>
        <div className="rounded-xl border border-stone-200 bg-white p-4">
          <span className="text-xs font-medium text-stone-500">Open seats</span>
          <p className="mt-1 text-2xl font-bold tabular-nums text-stone-900">{totalSeats}</p>
        </div>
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

      <div className="mt-6 overflow-hidden rounded-xl border border-stone-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-stone-200 text-left text-sm">
            <thead className="bg-stone-50 text-xs font-semibold uppercase tracking-wide text-stone-500">
              <tr>
                <th className="px-4 py-3">Event</th>
                <th className="px-4 py-3">Date & Venue</th>
                <th className="px-4 py-3">Price</th>
                <th className="px-4 py-3">Seats</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-stone-500">
                    Loading events...
                  </td>
                </tr>
              ) : events.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-stone-500">
                    No events created yet.
                  </td>
                </tr>
              ) : (
                events.map((event) => {
                  const past = isEventStarted(event.date_time);
                  const isAdding = addSeatsTargetId === event.id;
                  const isDeleting = deleteConfirmId === event.id;
                  const isBusy = busyId === event.id;

                  return (
                    <tr key={event.id} className="hover:bg-stone-50/60">
                      <td className="px-4 py-3.5 align-top">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs text-stone-500">{event.event_code}</span>
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[11px] font-medium capitalize ${getCategoryStyles(
                              event.category
                            )}`}
                          >
                            {event.category}
                          </span>
                          {past && (
                            <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[11px] font-medium text-stone-500">
                              Past
                            </span>
                          )}
                        </div>
                        <p className="mt-1 font-semibold text-stone-900">{event.name}</p>
                      </td>

                      <td className="px-4 py-3.5 align-top text-stone-600">
                        <p className="tabular-nums text-stone-800">{formatEventDate(event.date_time)}</p>
                        <p className="mt-0.5 text-xs text-stone-500">{event.venue}</p>
                      </td>

                      <td className="px-4 py-3.5 align-top font-semibold tabular-nums text-stone-900">
                        {formatPrice(event.ticket_price)}
                      </td>

                      <td className="px-4 py-3.5 align-top">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums ${
                            event.seats_available === 0
                              ? "bg-amber-50 text-amber-800"
                              : "bg-stone-100 text-stone-800"
                          }`}
                        >
                          {event.seats_available}
                        </span>
                      </td>

                      <td className="px-4 py-3.5 align-top">
                        <div className="flex flex-wrap items-center justify-end gap-2">
                          {isAdding ? (
                            <div className="flex items-center gap-1.5">
                              <input
                                type="number"
                                min="1"
                                step="1"
                                aria-label="Seats to add"
                                value={seatsInput}
                                onChange={(e) => setSeatsInput(e.target.value)}
                                className="w-20 rounded-lg border border-stone-300 px-2 py-1 text-xs tabular-nums focus:border-teal-600 focus:outline-none"
                              />
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleAddSeats(event)}
                                className="rounded-lg bg-teal-700 px-2.5 py-1 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
                              >
                                Add
                              </button>
                              <button
                                type="button"
                                onClick={() => setAddSeatsTargetId(null)}
                                className="rounded-lg border border-stone-200 px-2 py-1 text-xs text-stone-600 hover:bg-stone-100"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : isDeleting ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleDelete(event)}
                                className="rounded-lg bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
                              >
                                Confirm Delete
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteConfirmId(null)}
                                className="rounded-lg border border-stone-200 px-2 py-1 text-xs text-stone-600 hover:bg-stone-100"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setAddSeatsTargetId(event.id);
                                  setDeleteConfirmId(null);
                                  setSeatsInput("25");
                                }}
                                className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-teal-50/70 px-2.5 py-1 text-xs font-semibold text-teal-800 hover:bg-teal-100"
                              >
                                <PlusCircle className="h-3.5 w-3.5" />
                                Add Seats
                              </button>
                              <button
                                type="button"
                                onClick={() => openEdit(event)}
                                className="inline-flex items-center gap-1 rounded-lg border border-stone-200 px-2.5 py-1 text-xs font-medium text-stone-700 hover:bg-stone-100"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setDeleteConfirmId(event.id);
                                  setAddSeatsTargetId(null);
                                }}
                                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                Delete
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {formOpen && (
        <EventFormModal
          initialEvent={editingEvent}
          onClose={() => {
            setFormOpen(false);
            setEditingEvent(null);
          }}
          onSaved={handleSaved}
        />
      )}
    </main>
  );
}
