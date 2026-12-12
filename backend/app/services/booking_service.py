from datetime import datetime, timezone
from decimal import Decimal

from sqlalchemy.orm import Session

from app.core.exceptions import BusinessRuleError, ConflictError, ForbiddenError, NotFoundError
from app.models.user import User
from app.repositories.booking_repo import BookingRepository
from app.repositories.event_repo import EventRepository
from app.schemas.booking import AddSeatsRequest, BookTicketsRequest, BookingPublic
from app.schemas.event import EventPublic


class BookingService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.bookings = BookingRepository(db)
        self.events = EventRepository(db)

    def book_tickets(
        self,
        *,
        event_id: int,
        user: User,
        payload: BookTicketsRequest,
    ) -> BookingPublic:
        now = datetime.now(timezone.utc)
        # End any prior read transaction (e.g., auth lookup) so the conditional UPDATE
        # acquires SQLite's write lock cleanly at transaction start under concurrency.
        self.db.commit()

        unit_price = self.bookings.decrement_seats_if_bookable(
            event_id=event_id,
            tickets=payload.tickets,
            now=now,
        )
        if unit_price is None:
            self.db.rollback()
            event = self.events.get_by_id(event_id)
            if event is None:
                raise NotFoundError("Event not found.")
            if event.date_time <= now:
                raise BusinessRuleError("Cannot book tickets for an event that has already started.")
            raise BusinessRuleError(
                f"Only {event.seats_available} seat(s) available; cannot book {payload.tickets}."
            )

        total_price = (unit_price * payload.tickets).quantize(Decimal("0.01"))
        booking = self.bookings.create(
            user_id=user.id,
            event_id=event_id,
            tickets=payload.tickets,
            total_price=total_price,
            booked_at=now,
        )
        self.db.commit()
        self.db.refresh(booking)
        event = self.events.get_by_id(event_id)
        booking.event = event
        return BookingPublic.model_validate(booking)

    def add_seats(self, *, event_id: int, payload: AddSeatsRequest) -> EventPublic:
        self.db.commit()
        updated = self.bookings.increment_seats(event_id=event_id, seats=payload.seats)
        if not updated:
            self.db.rollback()
            raise NotFoundError("Event not found.")
        self.db.commit()

        event = self.events.get_by_id(event_id)
        return EventPublic.model_validate(event)

    def list_user_bookings(self, *, user: User) -> list[BookingPublic]:
        rows = self.bookings.list_by_user(user.id)
        return [BookingPublic.model_validate(row) for row in rows]

    def cancel_booking(self, *, booking_id: int, user: User) -> BookingPublic:
        now = datetime.now(timezone.utc)
        booking = self.bookings.get_by_id_with_event(booking_id)
        if booking is None:
            raise NotFoundError("Booking not found.")
        if booking.user_id != user.id:
            raise ForbiddenError("Only the user who created this booking can cancel it.")
        if booking.event.date_time <= now:
            raise BusinessRuleError("Cannot cancel a booking after the event has started.")

        event_id = booking.event_id
        tickets_to_restore = booking.tickets

        # End the read transaction before issuing the conditional write to avoid
        # SQLite DEFERRED->WRITE lock-upgrade contention under concurrent cancels.
        self.db.commit()

        transitioned = self.bookings.mark_cancelled_if_confirmed(
            booking_id=booking_id,
            user_id=user.id,
        )
        if not transitioned:
            self.db.rollback()
            raise ConflictError("This booking has already been cancelled.")

        self.bookings.increment_seats(event_id=event_id, seats=tickets_to_restore)
        self.db.commit()

        refreshed = self.bookings.get_by_id_with_event(booking_id)
        return BookingPublic.model_validate(refreshed)
