import base64
from urllib.parse import quote

from app.core.database import get_db
from app.main import app


def _oversized_login(client, monkeypatch, email, password):
    class _ForbiddenDB:
        def query(self, *args, **kwargs):
            raise AssertionError(
                "login endpoint must not run for oversized password"
            )

    monkeypatch.setitem(app.dependency_overrides, get_db, lambda: _ForbiddenDB())
    return client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": password},
    )


def test_login_73_byte_password_returns_422_without_echo(client, monkeypatch):
    password = "p" * 73
    response = _oversized_login(
        client,
        monkeypatch,
        "exists@example.com",
        password,
    )

    assert response.status_code == 422
    assert password not in response.text

    detail = response.json()["detail"]
    password_error = next(
        error for error in detail if error["loc"][-1] == "password"
    )
    assert password_error["loc"] == ["body", "password"]
    assert password_error["input"] == "[REDACTED]"
    assert "ctx" not in password_error
    assert "72 byte" in password_error["msg"]


def test_login_oversized_password_not_echoed_in_any_representation(
    client,
    monkeypatch,
):
    password = "é" * 37
    response = _oversized_login(
        client,
        monkeypatch,
        "exists@example.com",
        password,
    )

    assert response.status_code == 422
    body = response.text
    assert password not in body
    assert quote(password) not in body
    assert base64.b64encode(password.encode("utf-8")).decode("ascii") not in body
    assert password.encode("unicode_escape").decode("ascii") not in body

    detail = response.json()["detail"]
    password_error = next(
        error for error in detail if error["loc"][-1] == "password"
    )
    assert password_error["input"] == "[REDACTED]"


def test_login_oversized_response_identical_for_existing_and_missing_email(
    client,
    monkeypatch,
):
    password = "p" * 73
    existing = _oversized_login(
        client,
        monkeypatch,
        "exists@example.com",
        password,
    )
    missing = _oversized_login(
        client,
        monkeypatch,
        "missing@example.com",
        password,
    )

    assert existing.status_code == 422
    assert missing.status_code == 422
    assert existing.json() == missing.json()
    assert password not in existing.text
    assert password not in missing.text


def test_non_password_validation_still_returns_loc_and_message(client):
    response = client.post(
        "/api/v1/auth/login",
        json={"email": "not-an-email", "password": "valid-password"},
    )

    assert response.status_code == 422
    detail = response.json()["detail"]
    email_error = next(
        error for error in detail if error["loc"][-1] == "email"
    )
    assert email_error["loc"] == ["body", "email"]
    assert "email" in email_error["msg"].lower()
    assert email_error["input"] == "not-an-email"


def test_register_73_byte_password_returns_422_without_echo(client):
    password = "p" * 73
    response = client.post(
        "/api/v1/auth/register",
        json={
            "name": "Student Validation",
            "email": "register-validation@example.com",
            "password": password,
        },
    )

    assert response.status_code == 422
    assert password not in response.text

    detail = response.json()["detail"]
    password_error = next(
        error for error in detail if error["loc"][-1] == "password"
    )
    assert password_error["input"] == "[REDACTED]"
    assert "72 byte" in password_error["msg"]