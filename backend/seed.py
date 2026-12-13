"""Idempotent seed script for local development and demo walkthroughs.

Run from backend/:
    python seed.py
"""
from datetime import datetime, timedelta, timezone
from decimal import Decimal

from sqlalchemy import select

from app.core.database import SessionLocal, init_db
from app.core.security import hash_password
from app.models.booking import Booking
from app.models.event import Event
from app.models.user import User


def seed() -> None:
    init_db()
    now = datetime.now(timezone.utc).replace(minute=0, second=0, microsecond=0)

    users_spec = [
        ("Admin Organizer", "admin@eventbook.demo", "Admin@123", "admin"),
        ("Demo Attendee", "user@eventbook.demo", "User@123", "user"),
    ]

    events_spec = [
        {
            "event_code": "CONC-2026-01",
            "name": "Acoustic Monsoon Sessions",
            "venue": "NCPA Tata Theatre, Mumbai",
            "category": "concert",
            "date_time": now + timedelta(days=5, hours=13),
            "ticket_price": Decimal("45.00"),
            "seats_available": 120,
        },
        {
            "event_code": "CONF-2026-02",
            "name": "Software Craftsmanship India",
            "venue": "BIEC Convention Hall, Bengaluru",
            "category": "conference",
            "date_time": now + timedelta(days=12, hours=4),
            "ticket_price": Decimal("120.00"),
            "seats_available": 240,
        },
        {
            "event_code": "SPRT-2026-03",
            "name": "Champions Twilight Cricket Cup",
            "venue": "Narendra Modi Stadium, Ahmedabad",
            "category": "sports",
            "date_time": now + timedelta(days=18, hours=14),
            "ticket_price": Decimal("65.00"),
            "seats_available": 350,
        },
        {
            "event_code": "THTR-2026-04",
            "name": "Waiting for Godot (Stage Revival)",
            "venue": "Prithvi Theatre, Mumbai",
            "category": "theatre",
            "date_time": now + timedelta(days=9, hours=13),
            "ticket_price": Decimal("30.00"),
            "seats_available": 42,
        },
        {
            "event_code": "CONC-2026-05",
            "name": "Symphony Under the Stars (Sold Out)",
            "venue": "Jawaharlal Nehru Arena, New Delhi",
            "category": "concert",
            "date_time": now + timedelta(days=22, hours=14),
            "ticket_price": Decimal("85.00"),
            "seats_available": 0,
        },
        {
            "event_code": "CONF-2026-00",
            "name": "Distributed Systems Deep Dive",
            "venue": "HICC Novotel, Hyderabad",
            "category": "conference",
            "date_time": now - timedelta(days=2, hours=5),
            "ticket_price": Decimal("95.00"),
            "seats_available": 18,
        },
    ]

    with SessionLocal() as db:
        users_by_email: dict[str, User] = {}
        for name, email, password, role in users_spec:
            existing = db.scalar(select(User).where(User.email == email))
            if existing is None:
                existing = User(
                    name=name,
                    email=email,
                    password_hash=hash_password(password),
                    role=role,
                )
                db.add(existing)
                db.flush()
            users_by_email[email] = existing

        events_by_code: dict[str, Event] = {}
        for item in events_spec:
            existing = db.scalar(select(Event).where(Event.event_code == item["event_code"]))
            if existing is None:
                existing = Event(**item)
                db.add(existing)
                db.flush()
            events_by_code[item["event_code"]] = existing

        demo_user = users_by_email["user@eventbook.demo"]
        existing_bookings = db.scalars(
            select(Booking).where(Booking.user_id == demo_user.id)
        ).all()

        if not existing_bookings:
            concert = events_by_code["CONC-2026-01"]
            theatre = events_by_code["THTR-2026-04"]

            db.add(
                Booking(
                    user_id=demo_user.id,
                    event_id=concert.id,
                    tickets=2,
                    total_price=(concert.ticket_price * 2).quantize(Decimal("0.01")),
                    booked_at=now - timedelta(hours=4),
                    status="confirmed",
                )
            )
            concert.seats_available = max(0, concert.seats_available - 2)

            db.add(
                Booking(
                    user_id=demo_user.id,
                    event_id=theatre.id,
                    tickets=1,
                    total_price=theatre.ticket_price.quantize(Decimal("0.01")),
                    booked_at=now - timedelta(days=1),
                    status="cancelled",
                )
            )

        db.commit()

    print("Seed completed cleanly (admin@eventbook.demo / user@eventbook.demo + 6 sample events).")


if __name__ == "__main__":
    seed()
