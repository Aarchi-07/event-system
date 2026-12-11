from datetime import datetime, timezone

from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.exceptions import ConflictError, NotFoundError
from app.repositories.event_repo import EventRepository
from app.schemas.event import EventCreate, EventPublic, EventUpdate


class EventService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.events = EventRepository(db)

    def create_event(self, payload: EventCreate) -> EventPublic:
        if self.events.get_by_code(payload.event_code) is not None:
            raise ConflictError(f"Event code '{payload.event_code}' already exists.")

        try:
            event = self.events.create(payload.model_dump())
        except IntegrityError as exc:
            self.db.rollback()
            raise ConflictError(f"Event code '{payload.event_code}' already exists.") from exc
        return EventPublic.model_validate(event)

    def list_events(self, *, include_past: bool = False) -> list[EventPublic]:
        cutoff = None if include_past else datetime.now(timezone.utc)
        rows = self.events.list_events(after=cutoff)
        return [EventPublic.model_validate(row) for row in rows]

    def update_event(self, event_id: int, payload: EventUpdate) -> EventPublic:
        event = self.events.get_by_id(event_id)
        if event is None:
            raise NotFoundError("Event not found.")

        updates = {k: v for k, v in payload.model_dump(exclude_unset=True).items() if v is not None}
        new_code = updates.get("event_code")
        if new_code is not None and new_code != event.event_code:
            existing = self.events.get_by_code(new_code)
            if existing is not None and existing.id != event.id:
                raise ConflictError(f"Event code '{new_code}' already exists.")

        try:
            updated = self.events.update(event, updates)
        except IntegrityError as exc:
            self.db.rollback()
            raise ConflictError("Event code already exists.") from exc
        return EventPublic.model_validate(updated)

    def delete_event(self, event_id: int) -> None:
        event = self.events.get_by_id(event_id)
        if event is None:
            raise NotFoundError("Event not found.")
        self.events.delete(event)
