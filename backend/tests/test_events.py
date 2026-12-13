from datetime import datetime, timedelta, timezone

from tests.conftest import build_event_payload


def test_events_endpoints_require_authentication(client):
    assert client.get("/api/events").status_code == 401
    assert client.post("/api/events", json=build_event_payload()).status_code == 401
    assert client.put("/api/events/1", json={"name": "Updated"}).status_code == 401
    assert client.delete("/api/events/1").status_code == 401

    bad_headers = {"Authorization": "Bearer not-a-real-jwt"}
    assert client.get("/api/events", headers=bad_headers).status_code == 401


def test_non_admin_cannot_create_update_or_delete_events(client, admin_headers, user_headers):
    create_attempt = client.post("/api/events", json=build_event_payload(), headers=user_headers)
    assert create_attempt.status_code == 403

    created = client.post("/api/events", json=build_event_payload(), headers=admin_headers)
    assert created.status_code == 201
    event_id = created.json()["id"]

    update_attempt = client.put(
        f"/api/events/{event_id}",
        json={"name": "Unauthorized Edit"},
        headers=user_headers,
    )
    assert update_attempt.status_code == 403

    delete_attempt = client.delete(f"/api/events/{event_id}", headers=user_headers)
    assert delete_attempt.status_code == 403


def test_admin_can_create_event_and_trims_event_code(client, admin_headers):
    payload = build_event_payload(event_code="  CONF-2027  ", ticket_price=199.95, seats_available=250)
    response = client.post("/api/events", json=payload, headers=admin_headers)

    assert response.status_code == 201
    data = response.json()
    assert data["id"] >= 1
    assert data["event_code"] == "CONF-2027"
    assert data["name"] == payload["name"]
    assert data["venue"] == payload["venue"]
    assert data["category"] == "concert"
    assert data["ticket_price"] == 199.95
    assert data["seats_available"] == 250


def test_create_event_rejects_duplicate_event_code(client, admin_headers):
    first = client.post(
        "/api/events",
        json=build_event_payload(event_code="DUP-01"),
        headers=admin_headers,
    )
    assert first.status_code == 201

    duplicate = client.post(
        "/api/events",
        json=build_event_payload(event_code="  DUP-01  ", name="Another Show"),
        headers=admin_headers,
    )
    assert duplicate.status_code == 409
    assert "event_code" in duplicate.json()["detail"].lower() or "event code" in duplicate.json()["detail"].lower()

    listed = client.get("/api/events", headers=admin_headers)
    assert len(listed.json()) == 1


def test_list_events_returns_only_upcoming_events_sorted_ascending(client, admin_headers, user_headers):
    now = datetime.now(timezone.utc).replace(microsecond=0)
    past = build_event_payload(
        event_code="PAST-01",
        name="Yesterday Show",
        date_time=(now - timedelta(hours=3)).isoformat(),
    )
    later = build_event_payload(
        event_code="LATER-02",
        name="Next Month Concert",
        date_time=(now + timedelta(days=30)).isoformat(),
    )
    sooner = build_event_payload(
        event_code="SOON-01",
        name="Tomorrow Talk",
        date_time=(now + timedelta(days=1)).isoformat(),
    )

    for payload in (past, later, sooner):
        assert client.post("/api/events", json=payload, headers=admin_headers).status_code == 201

    upcoming_resp = client.get("/api/events", headers=user_headers)
    assert upcoming_resp.status_code == 200
    codes = [item["event_code"] for item in upcoming_resp.json()]
    assert codes == ["SOON-01", "LATER-02"]

    all_resp = client.get("/api/events?include_past=true", headers=user_headers)
    assert all_resp.status_code == 200
    assert [item["event_code"] for item in all_resp.json()] == ["PAST-01", "SOON-01", "LATER-02"]


def test_admin_can_update_event_and_duplicate_code_is_rejected(client, admin_headers):
    e1 = client.post("/api/events", json=build_event_payload(event_code="EVT-A"), headers=admin_headers).json()
    e2 = client.post("/api/events", json=build_event_payload(event_code="EVT-B"), headers=admin_headers).json()

    # Updating own fields while keeping same code succeeds
    ok = client.put(
        f"/api/events/{e1['id']}",
        json={"event_code": "EVT-A", "name": "Renamed Event", "ticket_price": 75.0},
        headers=admin_headers,
    )
    assert ok.status_code == 200
    assert ok.json()["name"] == "Renamed Event"
    assert ok.json()["ticket_price"] == 75.0

    # Updating to collide with EVT-B must fail with 409 and leave EVT-A intact
    collision = client.put(
        f"/api/events/{e1['id']}",
        json={"event_code": "EVT-B", "name": "Should Not Save"},
        headers=admin_headers,
    )
    assert collision.status_code == 409

    # Non-existent event returns 404
    missing = client.put("/api/events/99999", json={"name": "Ghost"}, headers=admin_headers)
    assert missing.status_code == 404

    events_by_id = {e["id"]: e for e in client.get("/api/events", headers=admin_headers).json()}
    assert events_by_id[e1["id"]]["event_code"] == "EVT-A"
    assert events_by_id[e1["id"]]["name"] == "Renamed Event"
    assert events_by_id[e2["id"]]["event_code"] == "EVT-B"


def test_admin_can_delete_event(client, admin_headers):
    created = client.post("/api/events", json=build_event_payload(event_code="DEL-1"), headers=admin_headers).json()

    deleted = client.delete(f"/api/events/{created['id']}", headers=admin_headers)
    assert deleted.status_code == 204

    second_delete = client.delete(f"/api/events/{created['id']}", headers=admin_headers)
    assert second_delete.status_code == 404

    assert client.get("/api/events", headers=admin_headers).json() == []


def test_create_event_rejects_invalid_price_and_seats(client, admin_headers):
    neg_price = client.post(
        "/api/events",
        json=build_event_payload(event_code="BAD-PRICE", ticket_price=-5),
        headers=admin_headers,
    )
    assert neg_price.status_code == 422

    neg_seats = client.post(
        "/api/events",
        json=build_event_payload(event_code="BAD-SEATS", seats_available=-1),
        headers=admin_headers,
    )
    assert neg_seats.status_code == 422

    blank_name = client.post(
        "/api/events",
        json=build_event_payload(event_code="BLANK-NAME", name="   "),
        headers=admin_headers,
    )
    assert blank_name.status_code == 422
