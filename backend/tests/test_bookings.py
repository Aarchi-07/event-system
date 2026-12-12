from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone

from fastapi.testclient import TestClient

from app.main import app as fastapi_app
from app.models.booking import Booking
from tests.conftest import build_event_payload


def test_book_tickets_decrements_seats_and_snapshots_total_price(
    client, admin_headers, user_headers, db_session
):
    created = client.post(
        "/api/events",
        json=build_event_payload(
            event_code="SNAP-01",
            ticket_price=45.5,
            seats_available=10,
        ),
        headers=admin_headers,
    ).json()
    event_id = created["id"]

    first_book = client.post(
        f"/api/events/{event_id}/book",
        json={"tickets": 3},
        headers=user_headers,
    )
    assert first_book.status_code == 201
    booking_data = first_book.json()
    assert booking_data["event_id"] == event_id
    assert booking_data["tickets"] == 3
    assert booking_data["total_price"] == 136.5
    assert booking_data["status"] == "confirmed"
    assert booking_data["booked_at"]

    # Seats available must now be 7
    listed = client.get("/api/events", headers=user_headers).json()
    assert listed[0]["seats_available"] == 7

    # Admin raises ticket price; existing booking's total_price must NOT change
    price_update = client.put(
        f"/api/events/{event_id}",
        json={"ticket_price": 99.0},
        headers=admin_headers,
    )
    assert price_update.status_code == 200

    db_session.expire_all()
    persisted = db_session.get(Booking, booking_data["id"])
    assert persisted is not None
    assert float(persisted.total_price) == 136.5

    # Subsequent booking snapshots the updated price
    second_book = client.post(
        f"/api/events/{event_id}/book",
        json={"tickets": 2},
        headers=user_headers,
    )
    assert second_book.status_code == 201
    assert second_book.json()["total_price"] == 198.0


def test_book_rejects_invalid_ticket_counts_and_preserves_seats(client, admin_headers, user_headers):
    event = client.post(
        "/api/events",
        json=build_event_payload(event_code="VAL-01", seats_available=10),
        headers=admin_headers,
    ).json()
    event_id = event["id"]

    for bad_value in (0, -2, 1.5, 2.0, True, False, "2"):
        resp = client.post(
            f"/api/events/{event_id}/book",
            json={"tickets": bad_value},
            headers=user_headers,
        )
        assert resp.status_code == 422, f"Expected 422 for tickets={bad_value!r}, got {resp.status_code}"

    too_many = client.post(
        f"/api/events/{event_id}/book",
        json={"tickets": 11},
        headers=user_headers,
    )
    assert too_many.status_code == 400

    # Verify seats_available remained completely unchanged
    current = client.get("/api/events", headers=user_headers).json()[0]
    assert current["seats_available"] == 10


def test_book_rejects_past_event_and_leaves_seats_unchanged(client, admin_headers, user_headers):
    past_dt = (datetime.now(timezone.utc) - timedelta(minutes=15)).replace(microsecond=0)
    past_event = client.post(
        "/api/events",
        json=build_event_payload(
            event_code="PAST-BOOK",
            date_time=past_dt.isoformat(),
            seats_available=20,
        ),
        headers=admin_headers,
    ).json()

    resp = client.post(
        f"/api/events/{past_event['id']}/book",
        json={"tickets": 2},
        headers=user_headers,
    )
    assert resp.status_code == 400
    assert "started" in resp.json()["detail"].lower() or "past" in resp.json()["detail"].lower()

    all_events = client.get("/api/events?include_past=true", headers=user_headers).json()
    assert all_events[0]["seats_available"] == 20


def test_book_auth_and_missing_event_handling(client, user_headers):
    assert client.post("/api/events/1/book", json={"tickets": 1}).status_code == 401
    assert (
        client.post("/api/events/99999/book", json={"tickets": 1}, headers=user_headers).status_code
        == 404
    )


def test_concurrent_bookings_cannot_oversell(client, admin_headers, user_headers):
    event = client.post(
        "/api/events",
        json=build_event_payload(event_code="RACE-01", seats_available=5),
        headers=admin_headers,
    ).json()
    event_id = event["id"]

    def attempt_booking() -> int:
        with TestClient(fastapi_app) as thread_client:
            resp = thread_client.post(
                f"/api/events/{event_id}/book",
                json={"tickets": 2},
                headers=user_headers,
            )
            return resp.status_code

    with ThreadPoolExecutor(max_workers=8) as pool:
        statuses = list(pool.map(lambda _: attempt_booking(), range(8)))

    assert statuses.count(201) == 2
    assert statuses.count(400) == 6

    refreshed = client.get("/api/events", headers=user_headers).json()[0]
    assert refreshed["seats_available"] == 1


def test_admin_add_seats_enforces_role_validation_and_updates_inventory(
    client, admin_headers, user_headers
):
    event = client.post(
        "/api/events",
        json=build_event_payload(event_code="SOLDOUT-1", seats_available=0),
        headers=admin_headers,
    ).json()
    event_id = event["id"]

    assert client.post(f"/api/events/{event_id}/add-seats", json={"seats": 10}).status_code == 401
    assert (
        client.post(
            f"/api/events/{event_id}/add-seats",
            json={"seats": 10},
            headers=user_headers,
        ).status_code
        == 403
    )

    for bad_seats in (0, -5, 1.5, True):
        bad = client.post(
            f"/api/events/{event_id}/add-seats",
            json={"seats": bad_seats},
            headers=admin_headers,
        )
        assert bad.status_code == 422

    missing = client.post(
        "/api/events/99999/add-seats",
        json={"seats": 25},
        headers=admin_headers,
    )
    assert missing.status_code == 404

    added = client.post(
        f"/api/events/{event_id}/add-seats",
        json={"seats": 50},
        headers=admin_headers,
    )
    assert added.status_code == 200
    assert added.json()["seats_available"] == 50

    booked = client.post(
        f"/api/events/{event_id}/book",
        json={"tickets": 4},
        headers=user_headers,
    )
    assert booked.status_code == 201
    assert client.get("/api/events", headers=user_headers).json()[0]["seats_available"] == 46
