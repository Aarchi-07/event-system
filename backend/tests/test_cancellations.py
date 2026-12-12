from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone

from fastapi.testclient import TestClient

from app.main import app as fastapi_app
from tests.conftest import build_event_payload


def test_my_bookings_returns_only_current_users_records_with_event_details(
    client, admin_headers, user_headers, second_user_headers
):
    assert client.get("/api/bookings/me").status_code == 401

    event = client.post(
        "/api/events",
        json=build_event_payload(
            event_code="MINE-01",
            name="Chamber Strings Live",
            venue="Royal Opera House",
            ticket_price=60.0,
            seats_available=20,
        ),
        headers=admin_headers,
    ).json()

    b1 = client.post(f"/api/events/{event['id']}/book", json={"tickets": 2}, headers=user_headers)
    assert b1.status_code == 201
    b2 = client.post(
        f"/api/events/{event['id']}/book",
        json={"tickets": 3},
        headers=second_user_headers,
    )
    assert b2.status_code == 201

    resp = client.get("/api/bookings/me", headers=user_headers)
    assert resp.status_code == 200
    items = resp.json()
    assert len(items) == 1
    assert items[0]["id"] == b1.json()["id"]
    assert items[0]["tickets"] == 2
    assert items[0]["total_price"] == 120.0
    assert items[0]["status"] == "confirmed"
    assert items[0]["event"]["event_code"] == "MINE-01"
    assert items[0]["event"]["name"] == "Chamber Strings Live"
    assert items[0]["event"]["venue"] == "Royal Opera House"


def test_owner_can_cancel_future_booking_and_restore_seats(client, admin_headers, user_headers):
    event = client.post(
        "/api/events",
        json=build_event_payload(event_code="CANC-01", seats_available=10),
        headers=admin_headers,
    ).json()
    booking = client.post(
        f"/api/events/{event['id']}/book",
        json={"tickets": 4},
        headers=user_headers,
    ).json()
    assert client.get("/api/events", headers=user_headers).json()[0]["seats_available"] == 6

    cancelled = client.post(f"/api/bookings/{booking['id']}/cancel", headers=user_headers)
    assert cancelled.status_code == 200
    assert cancelled.json()["status"] == "cancelled"
    assert cancelled.json()["tickets"] == 4

    assert client.get("/api/events", headers=user_headers).json()[0]["seats_available"] == 10


def test_only_booking_owner_can_cancel(client, admin_headers, user_headers, second_user_headers):
    event = client.post(
        "/api/events",
        json=build_event_payload(event_code="OWN-01", seats_available=10),
        headers=admin_headers,
    ).json()
    booking = client.post(
        f"/api/events/{event['id']}/book",
        json={"tickets": 3},
        headers=user_headers,
    ).json()

    other_user_attempt = client.post(
        f"/api/bookings/{booking['id']}/cancel",
        headers=second_user_headers,
    )
    assert other_user_attempt.status_code == 403

    admin_attempt = client.post(
        f"/api/bookings/{booking['id']}/cancel",
        headers=admin_headers,
    )
    assert admin_attempt.status_code == 403

    # Booking stays confirmed and seats stay deducted
    my_bookings = client.get("/api/bookings/me", headers=user_headers).json()
    assert my_bookings[0]["status"] == "confirmed"
    assert client.get("/api/events", headers=user_headers).json()[0]["seats_available"] == 7


def test_cannot_cancel_booking_after_event_started(client, admin_headers, user_headers):
    event = client.post(
        "/api/events",
        json=build_event_payload(event_code="STARTED-01", seats_available=10),
        headers=admin_headers,
    ).json()
    booking = client.post(
        f"/api/events/{event['id']}/book",
        json={"tickets": 2},
        headers=user_headers,
    ).json()

    # Move event start time into the past
    past_dt = (datetime.now(timezone.utc) - timedelta(minutes=5)).replace(microsecond=0)
    updated = client.put(
        f"/api/events/{event['id']}",
        json={"date_time": past_dt.isoformat()},
        headers=admin_headers,
    )
    assert updated.status_code == 200

    cancel_resp = client.post(f"/api/bookings/{booking['id']}/cancel", headers=user_headers)
    assert cancel_resp.status_code == 400
    assert "started" in cancel_resp.json()["detail"].lower()

    my_bookings = client.get("/api/bookings/me", headers=user_headers).json()
    assert my_bookings[0]["status"] == "confirmed"
    all_events = client.get("/api/events?include_past=true", headers=user_headers).json()
    assert all_events[0]["seats_available"] == 8


def test_cannot_cancel_twice_and_concurrent_cancels_restore_seats_once(
    client, admin_headers, user_headers
):
    event = client.post(
        "/api/events",
        json=build_event_payload(event_code="IDEMP-01", seats_available=10),
        headers=admin_headers,
    ).json()
    b1 = client.post(
        f"/api/events/{event['id']}/book",
        json={"tickets": 3},
        headers=user_headers,
    ).json()

    first_cancel = client.post(f"/api/bookings/{b1['id']}/cancel", headers=user_headers)
    assert first_cancel.status_code == 200

    second_cancel = client.post(f"/api/bookings/{b1['id']}/cancel", headers=user_headers)
    assert second_cancel.status_code == 409
    assert client.get("/api/events", headers=user_headers).json()[0]["seats_available"] == 10

    # Concurrent cancel race check
    b2 = client.post(
        f"/api/events/{event['id']}/book",
        json={"tickets": 4},
        headers=user_headers,
    ).json()
    assert client.get("/api/events", headers=user_headers).json()[0]["seats_available"] == 6

    def attempt_cancel() -> int:
        with TestClient(fastapi_app) as thread_client:
            resp = thread_client.post(f"/api/bookings/{b2['id']}/cancel", headers=user_headers)
            return resp.status_code

    with ThreadPoolExecutor(max_workers=6) as pool:
        statuses = list(pool.map(lambda _: attempt_cancel(), range(6)))

    assert statuses.count(200) == 1
    assert statuses.count(409) == 5
    assert client.get("/api/events", headers=user_headers).json()[0]["seats_available"] == 10


def test_cancel_requires_auth_and_returns_404_for_missing_booking(client, user_headers):
    assert client.post("/api/bookings/1/cancel").status_code == 401
    assert client.post("/api/bookings/99999/cancel", headers=user_headers).status_code == 404
