from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import get_current_user, require_admin
from app.models.user import User
from app.schemas.event import EventCreate, EventPublic, EventUpdate
from app.services.event_service import EventService

router = APIRouter(prefix="/api/events", tags=["events"])


@router.post("", response_model=EventPublic, status_code=status.HTTP_201_CREATED)
def create_event(
    payload: EventCreate,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> EventPublic:
    return EventService(db).create_event(payload)


@router.get("", response_model=list[EventPublic])
def list_events(
    include_past: bool = Query(default=False),
    _user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[EventPublic]:
    return EventService(db).list_events(include_past=include_past)


@router.put("/{event_id}", response_model=EventPublic)
def update_event(
    event_id: int,
    payload: EventUpdate,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> EventPublic:
    return EventService(db).update_event(event_id, payload)


@router.delete("/{event_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_event(
    event_id: int,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> Response:
    EventService(db).delete_event(event_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
