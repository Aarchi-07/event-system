from datetime import datetime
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
