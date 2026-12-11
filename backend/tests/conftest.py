from collections.abc import Generator
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session, sessionmaker

import app.models  # noqa: F401
from app.core.database import Base, create_db_engine, get_db
from app.main import app as fastapi_app


@pytest.fixture()
def db_session_factory(tmp_path: Path):
    """Creates an isolated file-based SQLite database per test."""
    db_file = tmp_path / "test_events.db"
    test_engine = create_db_engine(f"sqlite:///{db_file.as_posix()}")
    Base.metadata.create_all(bind=test_engine)
    testing_session_local = sessionmaker(
        bind=test_engine,
        autocommit=False,
        autoflush=False,
        expire_on_commit=False,
    )
    try:
        yield testing_session_local
    finally:
        test_engine.dispose()


@pytest.fixture()
def db_session(db_session_factory) -> Generator[Session, None, None]:
    session = db_session_factory()
    try:
        yield session
    finally:
        session.close()


@pytest.fixture()
def client(db_session_factory) -> Generator[TestClient, None, None]:
    def _override_get_db() -> Generator[Session, None, None]:
        db = db_session_factory()
        try:
            yield db
        finally:
            db.close()

    fastapi_app.dependency_overrides[get_db] = _override_get_db
    with TestClient(fastapi_app) as test_client:
        yield test_client
    fastapi_app.dependency_overrides.clear()


def register_and_get_headers(
    client: TestClient,
    *,
    name: str,
    email: str,
    password: str = "Password123!",
    role: str = "user",
) -> dict[str, str]:
    resp = client.post(
        "/api/auth/register",
        json={"name": name, "email": email, "password": password, "role": role},
    )
    assert resp.status_code == 201, resp.text
    token = resp.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture()
def admin_headers(client: TestClient) -> dict[str, str]:
    return register_and_get_headers(
        client,
        name="Admin User",
        email="admin@example.com",
        role="admin",
    )


@pytest.fixture()
def user_headers(client: TestClient) -> dict[str, str]:
    return register_and_get_headers(
        client,
        name="Regular User",
        email="user@example.com",
        role="user",
    )


@pytest.fixture()
def second_user_headers(client: TestClient) -> dict[str, str]:
    return register_and_get_headers(
        client,
        name="Second User",
        email="second@example.com",
        role="user",
    )


def build_event_payload(**overrides: Any) -> dict[str, Any]:
    future_dt = (datetime.now(timezone.utc) + timedelta(days=10)).replace(microsecond=0)
    payload: dict[str, Any] = {
        "event_code": "EVT-100",
        "name": "Indie Acoustic Evening",
        "venue": "National Centre Hall",
        "category": "concert",
        "date_time": future_dt.isoformat(),
        "ticket_price": 49.5,
        "seats_available": 100,
    }
    payload.update(overrides)
    return payload
