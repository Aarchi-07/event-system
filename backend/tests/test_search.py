from datetime import datetime, timedelta, timezone

import pytest

from tests.conftest import build_event_payload


@pytest.fixture()
def seeded_events(client, admin_headers):
    now = datetime.now(timezone.utc).replace(microsecond=0)
    samples = [
        build_event_payload(
            event_code="JAZZ-01",
            name="Midnight Jazz Quartet",
            venue="Blue Note Auditorium, Mumbai",
            category="concert",
            date_time=(now + timedelta(days=5)).isoformat(),
            ticket_price=120.0,
            seats_available=80,
        ),
        build_event_payload(
            event_code="PYCON-26",
            name="Python Craft Summit",
            venue="Grand Tech Convention Centre, Bengaluru",
            category="conference",
            date_time=(now + timedelta(days=15)).isoformat(),
            ticket_price=250.0,
            seats_available=300,
        ),
        build_event_payload(
            event_code="DERBY-09",
            name="City Premier Football Derby",
            venue="National Arena Stadium, Mumbai",
            category="sports",
            date_time=(now + timedelta(days=25)).isoformat(),
            ticket_price=45.0,
            seats_available=500,
        ),
        build_event_payload(
            event_code="STAGE-04",
            name="The Glass Menagerie Live",
            venue="Prithvi Studio Theatre, Mumbai",
            category="theatre",
            date_time=(now + timedelta(days=10)).isoformat(),
            ticket_price=80.0,
            seats_available=60,
        ),
        build_event_payload(
            event_code="OLD-JAZZ",
            name="Classic Jazz Retrospective",
            venue="Blue Note Auditorium, Mumbai",
            category="concert",
            date_time=(now - timedelta(days=3)).isoformat(),
            ticket_price=90.0,
            seats_available=20,
        ),
    ]
    for item in samples:
        resp = client.post("/api/events", json=item, headers=admin_headers)
        assert resp.status_code == 201
    return now


def test_search_requires_auth(client):
    assert client.get("/api/events/search").status_code == 401


def test_search_by_name_venue_and_category_case_insensitive(client, user_headers, seeded_events):
    by_name = client.get("/api/events/search?name=jazz", headers=user_headers)
    assert by_name.status_code == 200
    assert [e["event_code"] for e in by_name.json()] == ["JAZZ-01"]

    by_venue = client.get("/api/events/search?venue=bengaluru", headers=user_headers)
    assert by_venue.status_code == 200
    assert [e["event_code"] for e in by_venue.json()] == ["PYCON-26"]

    by_cat = client.get("/api/events/search?category=THEATRE", headers=user_headers)
    assert by_cat.status_code == 200
    assert [e["event_code"] for e in by_cat.json()] == ["STAGE-04"]


def test_search_by_date_range_and_price_range(client, user_headers, seeded_events):
    now = seeded_events
    date_from = (now + timedelta(days=8)).isoformat()
    date_to = (now + timedelta(days=20)).isoformat()

    by_date = client.get(
        "/api/events/search",
        params={"date_from": date_from, "date_to": date_to},
        headers=user_headers,
    )
    assert by_date.status_code == 200
    assert [e["event_code"] for e in by_date.json()] == ["STAGE-04", "PYCON-26"]

    by_price = client.get(
        "/api/events/search",
        params={"min_price": 60, "max_price": 150},
        headers=user_headers,
    )
    assert by_price.status_code == 200
    assert [e["event_code"] for e in by_price.json()] == ["JAZZ-01", "STAGE-04"]


def test_search_combines_multiple_filters_and_optional_past(client, user_headers, seeded_events):
    combined = client.get(
        "/api/events/search",
        params={
            "venue": "mumbai",
            "min_price": 70,
            "max_price": 130,
            "category": "concert",
        },
        headers=user_headers,
    )
    assert combined.status_code == 200
    assert [e["event_code"] for e in combined.json()] == ["JAZZ-01"]

    with_past = client.get(
        "/api/events/search",
        params={"name": "jazz", "include_past": "true"},
        headers=user_headers,
    )
    assert with_past.status_code == 200
    assert [e["event_code"] for e in with_past.json()] == ["OLD-JAZZ", "JAZZ-01"]


def test_search_supports_date_only_strings_and_rejects_malformed_dates(
    client, user_headers, seeded_events
):
    target_day = (seeded_events + timedelta(days=10)).date().isoformat()
    same_day = client.get(
        "/api/events/search",
        params={"date_from": target_day, "date_to": target_day},
        headers=user_headers,
    )
    assert same_day.status_code == 200
    assert [e["event_code"] for e in same_day.json()] == ["STAGE-04"]

    bad_date = client.get(
        "/api/events/search",
        params={"date_from": "not-a-date"},
        headers=user_headers,
    )
    assert bad_date.status_code == 400
