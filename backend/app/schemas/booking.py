from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field, StrictInt, field_serializer


class BookTicketsRequest(BaseModel):
    tickets: StrictInt = Field(..., ge=1)


class AddSeatsRequest(BaseModel):
    seats: StrictInt = Field(..., ge=1)


class BookingEventSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    event_code: str
    name: str
    venue: str
    category: str
    date_time: datetime
    ticket_price: Decimal

    @field_serializer("ticket_price")
    def serialize_price(self, value: Decimal) -> float:
        return float(value)


class BookingPublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    event_id: int
    tickets: int
    total_price: Decimal
    booked_at: datetime
    status: str
    event: BookingEventSummary | None = None

    @field_serializer("total_price")
    def serialize_total_price(self, value: Decimal) -> float:
        return float(value)
