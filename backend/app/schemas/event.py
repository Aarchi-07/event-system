from datetime import datetime, timezone
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field, StrictInt, field_serializer, field_validator


def _strip_required(value: str, field_label: str) -> str:
    cleaned = value.strip()
    if not cleaned:
        raise ValueError(f"{field_label} cannot be blank.")
    return cleaned


def _normalize_utc(value: datetime) -> datetime:
    if value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc)


class EventCreate(BaseModel):
    event_code: str = Field(..., min_length=1, max_length=64)
    name: str = Field(..., min_length=1, max_length=200)
    venue: str = Field(..., min_length=1, max_length=200)
    category: str = Field(..., min_length=1, max_length=64)
    date_time: datetime
    ticket_price: Decimal = Field(..., ge=Decimal("0"))
    seats_available: StrictInt = Field(..., ge=0)

    @field_validator("event_code")
    @classmethod
    def clean_event_code(cls, value: str) -> str:
        return _strip_required(value, "Event code")

    @field_validator("name")
    @classmethod
    def clean_name(cls, value: str) -> str:
        return _strip_required(value, "Event name")

    @field_validator("venue")
    @classmethod
    def clean_venue(cls, value: str) -> str:
        return _strip_required(value, "Venue")

    @field_validator("category")
    @classmethod
    def clean_category(cls, value: str) -> str:
        return _strip_required(value, "Category").lower()

    @field_validator("date_time")
    @classmethod
    def clean_date_time(cls, value: datetime) -> datetime:
        return _normalize_utc(value)

    @field_validator("ticket_price")
    @classmethod
    def quantize_price(cls, value: Decimal) -> Decimal:
        return value.quantize(Decimal("0.01"))


class EventUpdate(BaseModel):
    event_code: str | None = Field(default=None, min_length=1, max_length=64)
    name: str | None = Field(default=None, min_length=1, max_length=200)
    venue: str | None = Field(default=None, min_length=1, max_length=200)
    category: str | None = Field(default=None, min_length=1, max_length=64)
    date_time: datetime | None = None
    ticket_price: Decimal | None = Field(default=None, ge=Decimal("0"))
    seats_available: StrictInt | None = Field(default=None, ge=0)

    @field_validator("event_code")
    @classmethod
    def clean_event_code(cls, value: str | None) -> str | None:
        return None if value is None else _strip_required(value, "Event code")

    @field_validator("name")
    @classmethod
    def clean_name(cls, value: str | None) -> str | None:
        return None if value is None else _strip_required(value, "Event name")

    @field_validator("venue")
    @classmethod
    def clean_venue(cls, value: str | None) -> str | None:
        return None if value is None else _strip_required(value, "Venue")

    @field_validator("category")
    @classmethod
    def clean_category(cls, value: str | None) -> str | None:
        return None if value is None else _strip_required(value, "Category").lower()

    @field_validator("date_time")
    @classmethod
    def clean_date_time(cls, value: datetime | None) -> datetime | None:
        return None if value is None else _normalize_utc(value)

    @field_validator("ticket_price")
    @classmethod
    def quantize_price(cls, value: Decimal | None) -> Decimal | None:
        return None if value is None else value.quantize(Decimal("0.01"))


class EventPublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    event_code: str
    name: str
    venue: str
    category: str
    date_time: datetime
    ticket_price: Decimal
    seats_available: int

    @field_serializer("ticket_price")
    def serialize_price(self, value: Decimal) -> float:
        return float(value)
