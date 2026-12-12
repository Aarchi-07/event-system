from datetime import date, datetime, time, timezone
from decimal import Decimal

from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.exceptions import BusinessRuleError, ConflictError, NotFoundError
from app.repositories.event_repo import EventRepository
from app.schemas.event import EventCreate, EventPublic, EventUpdate


def _parse_date_bound(raw: str | None, *, end_of_day: bool) -> datetime | None:
    if raw is None or not raw.strip():
        return None
    cleaned = raw.strip()
    if len(cleaned) == 10:
        try:
            parsed_date = date.fromisoformat(cleaned)
        except ValueError as exc:
            raise BusinessRuleError(f"Invalid date format: '{raw}'. Use ISO-8601 format.") from exc
        bound_time = time(23, 59, 59, 999999) if end_of_day else time(0, 0, 0)
        return datetime.combine(parsed_date, bound_time, tzinfo=timezone.utc)

    try:
        parsed_dt = datetime.fromisoformat(cleaned.replace("Z", "+00:00"))
    except ValueError as exc:
        raise BusinessRuleError(f"Invalid datetime format: '{raw}'. Use ISO-8601 format.") from exc
    if parsed_dt.tzinfo is None:
        return parsed_dt.replace(tzinfo=timezone.utc)
    return parsed_dt.astimezone(timezone.utc)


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

    def search_events(
        self,
        *,
        name: str | None = None,
        venue: str | None = None,
        category: str | None = None,
        date_from: str | None = None,
        date_to: str | None = None,
        min_price: Decimal | None = None,
        max_price: Decimal | None = None,
        include_past: bool = False,
    ) -> list[EventPublic]:
        parsed_from = _parse_date_bound(date_from, end_of_day=False)
        parsed_to = _parse_date_bound(date_to, end_of_day=True)
        # Respect explicit date bounds if supplied; otherwise hide past events by default.
        upcoming_after = (
            None
            if include_past or parsed_from is not None or parsed_to is not None
            else datetime.now(timezone.utc)
        )
        rows = self.events.search(
            name=name.strip() if name else None,
            venue=venue.strip() if venue else None,
            category=category.strip() if category else None,
            date_from=parsed_from,
            date_to=parsed_to,
            min_price=min_price,
            max_price=max_price,
            upcoming_after=upcoming_after,
        )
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
