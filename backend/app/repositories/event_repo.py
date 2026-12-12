from datetime import datetime
from decimal import Decimal
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.event import Event


class EventRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def get_by_id(self, event_id: int) -> Event | None:
        return self.db.get(Event, event_id)

    def get_by_code(self, event_code: str) -> Event | None:
        stmt = select(Event).where(Event.event_code == event_code)
        return self.db.scalar(stmt)

    def list_events(self, *, after: datetime | None = None) -> list[Event]:
        stmt = select(Event)
        if after is not None:
            stmt = stmt.where(Event.date_time > after)
        stmt = stmt.order_by(Event.date_time.asc(), Event.id.asc())
        return list(self.db.scalars(stmt).all())

    def search(
        self,
        *,
        name: str | None = None,
        venue: str | None = None,
        category: str | None = None,
        date_from: datetime | None = None,
        date_to: datetime | None = None,
        min_price: Decimal | None = None,
        max_price: Decimal | None = None,
        upcoming_after: datetime | None = None,
    ) -> list[Event]:
        stmt = select(Event)
        if upcoming_after is not None:
            stmt = stmt.where(Event.date_time > upcoming_after)
        if name:
            stmt = stmt.where(Event.name.ilike(f"%{name}%"))
        if venue:
            stmt = stmt.where(Event.venue.ilike(f"%{venue}%"))
        if category:
            stmt = stmt.where(Event.category.ilike(f"%{category}%"))
        if date_from is not None:
            stmt = stmt.where(Event.date_time >= date_from)
        if date_to is not None:
            stmt = stmt.where(Event.date_time <= date_to)
        if min_price is not None:
            stmt = stmt.where(Event.ticket_price >= min_price)
        if max_price is not None:
            stmt = stmt.where(Event.ticket_price <= max_price)

        stmt = stmt.order_by(Event.date_time.asc(), Event.id.asc())
        return list(self.db.scalars(stmt).all())

    def create(self, data: dict[str, Any]) -> Event:
        event = Event(**data)
        self.db.add(event)
        self.db.commit()
        self.db.refresh(event)
        return event

    def update(self, event: Event, updates: dict[str, Any]) -> Event:
        for field, value in updates.items():
            setattr(event, field, value)
        self.db.commit()
        self.db.refresh(event)
        return event

    def delete(self, event: Event) -> None:
        self.db.delete(event)
        self.db.commit()
