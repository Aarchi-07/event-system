from datetime import datetime
from decimal import Decimal

from sqlalchemy import select, update
from sqlalchemy.orm import Session, joinedload

from app.models.booking import Booking
from app.models.event import Event


class BookingRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def get_by_id_with_event(self, booking_id: int) -> Booking | None:
        stmt = (
            select(Booking)
            .options(joinedload(Booking.event))
            .where(Booking.id == booking_id)
        )
        return self.db.scalar(stmt)

    def list_by_user(self, user_id: int) -> list[Booking]:
        stmt = (
            select(Booking)
            .options(joinedload(Booking.event))
            .where(Booking.user_id == user_id)
            .order_by(Booking.booked_at.desc(), Booking.id.desc())
        )
        return list(self.db.scalars(stmt).all())

    def mark_cancelled_if_confirmed(self, *, booking_id: int, user_id: int) -> bool:
        """Atomically transitions a confirmed booking to cancelled exactly once."""
        stmt = (
            update(Booking)
            .where(
                Booking.id == booking_id,
                Booking.user_id == user_id,
                Booking.status == "confirmed",
            )
            .values(status="cancelled")
        )
        result = self.db.execute(stmt)
        return result.rowcount == 1

    def decrement_seats_if_bookable(
        self,
        *,
        event_id: int,
        tickets: int,
        now: datetime,
    ) -> Decimal | None:
        """Atomically deducts seats only when the event is upcoming and has enough seats.

        Returns the snapshotted unit ticket_price if updated, or None if conditions failed.
        """
        stmt = (
            update(Event)
            .where(
                Event.id == event_id,
                Event.seats_available >= tickets,
                Event.date_time > now,
            )
            .values(seats_available=Event.seats_available - tickets)
            .returning(Event.ticket_price)
        )
        return self.db.execute(stmt).scalar_one_or_none()

    def increment_seats(self, *, event_id: int, seats: int) -> bool:
        stmt = (
            update(Event)
            .where(Event.id == event_id)
            .values(seats_available=Event.seats_available + seats)
        )
        result = self.db.execute(stmt)
        return result.rowcount == 1

    def create(
        self,
        *,
        user_id: int,
        event_id: int,
        tickets: int,
        total_price: Decimal,
        booked_at: datetime,
    ) -> Booking:
        booking = Booking(
            user_id=user_id,
            event_id=event_id,
            tickets=tickets,
            total_price=total_price,
            booked_at=booked_at,
            status="confirmed",
        )
        self.db.add(booking)
        return booking
