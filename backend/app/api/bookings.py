from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import get_current_user, require_admin
from app.models.user import User
from app.schemas.booking import AddSeatsRequest, BookTicketsRequest, BookingPublic
from app.schemas.event import EventPublic
from app.services.booking_service import BookingService

router = APIRouter(prefix="/api", tags=["bookings"])


@router.post(
    "/events/{event_id}/book",
    response_model=BookingPublic,
    status_code=status.HTTP_201_CREATED,
)
def book_tickets(
    event_id: int,
    payload: BookTicketsRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> BookingPublic:
    return BookingService(db).book_tickets(event_id=event_id, user=current_user, payload=payload)


@router.post("/events/{event_id}/add-seats", response_model=EventPublic)
def add_seats(
    event_id: int,
    payload: AddSeatsRequest,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> EventPublic:
    return BookingService(db).add_seats(event_id=event_id, payload=payload)


@router.get("/bookings/me", response_model=list[BookingPublic])
def list_my_bookings(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[BookingPublic]:
    return BookingService(db).list_user_bookings(user=current_user)


@router.post("/bookings/{booking_id}/cancel", response_model=BookingPublic)
def cancel_booking(
    booking_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> BookingPublic:
    return BookingService(db).cancel_booking(booking_id=booking_id, user=current_user)
