def test_register_creates_regular_user_and_returns_token(client):
    response = client.post(
        "/api/auth/register",
        json={
            "name": "Priya Nair",
            "email": "priya@example.com",
            "password": "Password123!",
        },
    )

    assert response.status_code == 201
    body = response.json()
    assert body["token_type"] == "bearer"
    assert isinstance(body["access_token"], str) and len(body["access_token"]) > 20
    assert body["user"]["name"] == "Priya Nair"
    assert body["user"]["email"] == "priya@example.com"
    assert body["user"]["role"] == "user"
    assert "password" not in body["user"]
    assert "password_hash" not in body["user"]


def test_register_allows_admin_role(client):
    response = client.post(
        "/api/auth/register",
        json={
            "name": "Rohan Admin",
            "email": "admin@example.com",
            "password": "AdminPassword123!",
            "role": "admin",
        },
    )

    assert response.status_code == 201
    assert response.json()["user"]["role"] == "admin"


def test_register_rejects_duplicate_email_case_insensitively(client):
    payload = {
        "name": "Meera Sen",
        "email": "Meera@Example.com",
        "password": "Password123!",
    }
    first = client.post("/api/auth/register", json=payload)
    assert first.status_code == 201

    second = client.post(
        "/api/auth/register",
        json={
            "name": "Meera Duplicate",
            "email": "meera@example.com",
            "password": "AnotherPassword123!",
        },
    )
    assert second.status_code == 409
    assert "email" in second.json()["detail"].lower()


def test_register_rejects_invalid_payloads(client):
    bad_role = client.post(
        "/api/auth/register",
        json={
            "name": "Test User",
            "email": "badrole@example.com",
            "password": "Password123!",
            "role": "superadmin",
        },
    )
    assert bad_role.status_code == 422

    short_password = client.post(
        "/api/auth/register",
        json={
            "name": "Test User",
            "email": "short@example.com",
            "password": "123",
        },
    )
    assert short_password.status_code == 422

    blank_name = client.post(
        "/api/auth/register",
        json={
            "name": "   ",
            "email": "blank@example.com",
            "password": "Password123!",
        },
    )
    assert blank_name.status_code == 422


def test_login_returns_jwt_for_valid_credentials(client):
    client.post(
        "/api/auth/register",
        json={
            "name": "Kabir Mehta",
            "email": "kabir@example.com",
            "password": "CorrectPassword99",
        },
    )

    response = client.post(
        "/api/auth/login",
        json={
            "email": "KABIR@EXAMPLE.COM",
            "password": "CorrectPassword99",
        },
    )

    assert response.status_code == 200
    body = response.json()
    assert body["token_type"] == "bearer"
    assert isinstance(body["access_token"], str) and len(body["access_token"]) > 20
    assert body["user"]["email"] == "kabir@example.com"


def test_login_rejects_wrong_password_and_unknown_email(client):
    client.post(
        "/api/auth/register",
        json={
            "name": "Ananya Roy",
            "email": "ananya@example.com",
            "password": "RealPassword1!",
        },
    )

    wrong_pw = client.post(
        "/api/auth/login",
        json={"email": "ananya@example.com", "password": "WrongPassword1!"},
    )
    assert wrong_pw.status_code == 401

    unknown_email = client.post(
        "/api/auth/login",
        json={"email": "nobody@example.com", "password": "RealPassword1!"},
    )
    assert unknown_email.status_code == 401


def test_me_endpoint_and_health_check(client, user_headers):
    assert client.get("/health").json() == {"status": "ok"}

    me = client.get("/api/auth/me", headers=user_headers)
    assert me.status_code == 200
    assert me.json()["email"] == "user@example.com"
    assert me.json()["role"] == "user"
