import os

import pytest
from sqlalchemy.engine import make_url

import db_guard
from db_guard import TEST_DB, InvalidTestDatabaseError, validate_test_database

PROJECT_URL = (
    "postgresql+psycopg2://project_user:project_pass"
    "@db.example.com:5432/smart_canteen_db"
)
OK_TEST_URL = (
    "postgresql+psycopg2://project_user:test_pass"
    "@db.example.com:5432/smart_canteen_test_phase7b"
)


def url_with(**changes) -> str:
    changes.setdefault("database", TEST_DB)
    url = make_url(PROJECT_URL)
    for field, value in changes.items():
        url = url.set(**{field: value})
    return url.render_as_string(hide_password=False)


def test_derived_test_database_uses_exact_name(monkeypatch):
    monkeypatch.setenv("DATABASE_URL", PROJECT_URL)
    monkeypatch.delenv("TEST_DATABASE_URL", raising=False)

    info = validate_test_database(project_url=PROJECT_URL)

    assert info.database == TEST_DB == "smart_canteen_test_phase7b"
    assert info.host == "db.example.com"
    assert info.port == 5432
    assert os.environ["DATABASE_URL"].endswith(f"/{TEST_DB}")


def test_explicit_test_database_url_is_accepted(monkeypatch):
    monkeypatch.setenv("TEST_DATABASE_URL", OK_TEST_URL)

    info = validate_test_database(project_url=PROJECT_URL)

    assert info.database == TEST_DB
    assert info.host == "db.example.com"
    assert info.port == 5432


def test_rejects_test_database_that_equals_project_database(monkeypatch):
    monkeypatch.setenv("TEST_DATABASE_URL", PROJECT_URL)

    with pytest.raises(InvalidTestDatabaseError) as exc:
        validate_test_database(project_url=PROJECT_URL)

    message = str(exc.value)
    assert "must differ from the project database" in message
    assert "smart_canteen_test_phase7b" not in message
    assert "project_pass" not in message
    assert "postgresql+psycopg2://" not in message


def test_rejects_mismatched_host(monkeypatch):
    monkeypatch.setenv("TEST_DATABASE_URL", url_with(host="other.example.com"))

    with pytest.raises(InvalidTestDatabaseError) as exc:
        validate_test_database(project_url=PROJECT_URL)

    assert "host" in str(exc.value)
    assert "project_pass" not in str(exc.value)


def test_rejects_mismatched_port(monkeypatch):
    monkeypatch.setenv("TEST_DATABASE_URL", url_with(port=5433))

    with pytest.raises(InvalidTestDatabaseError) as exc:
        validate_test_database(project_url=PROJECT_URL)

    assert "port" in str(exc.value)
    assert "project_pass" not in str(exc.value)


def test_rejects_mismatched_username(monkeypatch):
    monkeypatch.setenv("TEST_DATABASE_URL", url_with(username="other_user"))

    with pytest.raises(InvalidTestDatabaseError) as exc:
        validate_test_database(project_url=PROJECT_URL)

    assert "username" in str(exc.value)
    assert "project_pass" not in str(exc.value)


def test_rejects_different_driver(monkeypatch):
    monkeypatch.setenv(
        "TEST_DATABASE_URL",
        url_with(drivername="postgresql+psycopg", database=TEST_DB),
    )

    with pytest.raises(InvalidTestDatabaseError) as exc:
        validate_test_database(project_url=PROJECT_URL)

    assert "driver" in str(exc.value)
    assert "project_pass" not in str(exc.value)


def test_rejects_project_database_in_project_config(monkeypatch):
    monkeypatch.setenv("DATABASE_URL", "postgresql+psycopg2://u:p@h:5432/other_db")

    with pytest.raises(InvalidTestDatabaseError) as exc:
        validate_test_database(
            project_url="postgresql+psycopg2://u:p@h:5432/other_db"
        )

    assert "smart_canteen_db" in str(exc.value)


def test_rejects_postgresql_prefixed_but_invalid_project_driver(monkeypatch):
    project_url = (
        "postgresqlfake+psycopg2://project_user:secret_password"
        "@db.example.com:5432/smart_canteen_db"
    )
    monkeypatch.delenv("TEST_DATABASE_URL", raising=False)

    with pytest.raises(InvalidTestDatabaseError) as exc:
        validate_test_database(project_url=project_url)

    message = str(exc.value)
    assert "PostgreSQL" in message
    assert "secret_password" not in message
    assert "postgresqlfake" not in message
    assert exc.value.__cause__ is None


def test_rejects_postgresqlfake_project_driver(monkeypatch):
    project_url = (
        "postgresqlfake://project_user:secret_password"
        "@db.example.com:5432/smart_canteen_db"
    )
    monkeypatch.delenv("TEST_DATABASE_URL", raising=False)

    with pytest.raises(InvalidTestDatabaseError) as exc:
        validate_test_database(project_url=project_url)

    message = str(exc.value)
    assert "PostgreSQL" in message
    assert "secret_password" not in message
    assert "postgresqlfake" not in message
    assert exc.value.__cause__ is None


def test_rejects_postgresqlfake_test_driver(monkeypatch):
    monkeypatch.setenv(
        "TEST_DATABASE_URL",
        "postgresqlfake://project_user:test_pass"
        "@db.example.com:5432/smart_canteen_test_phase7b",
    )

    with pytest.raises(InvalidTestDatabaseError) as exc:
        validate_test_database(project_url=PROJECT_URL)

    message = str(exc.value)
    assert "driver" in message
    assert "postgresqlfake" not in message
    assert "test_pass" not in message
    assert exc.value.__cause__ is None


def test_error_messages_do_not_leak_password_or_url(monkeypatch):
    monkeypatch.setenv("TEST_DATABASE_URL", PROJECT_URL)

    with pytest.raises(InvalidTestDatabaseError) as exc:
        validate_test_database(project_url=PROJECT_URL)

    message = str(exc.value)
    assert "project_pass" not in message
    assert "postgresql+psycopg2://" not in message


def test_rejects_non_postgresql_project_driver(monkeypatch):
    project_url = (
        "mysql+pymysql://project_user:secret_password"
        "@db.example.com:3306/smart_canteen_db"
    )
    monkeypatch.delenv("TEST_DATABASE_URL", raising=False)

    with pytest.raises(InvalidTestDatabaseError) as exc:
        validate_test_database(project_url=project_url)

    message = str(exc.value)
    assert "PostgreSQL" in message
    assert "secret_password" not in message
    assert "mysql+pymysql" not in message
    assert "db.example.com" not in message
    assert exc.value.__cause__ is None


def test_legacy_undefined_exception_name_is_not_present():
    assert not hasattr(db_guard, "TestDatabaseError")
    assert hasattr(db_guard, "InvalidTestDatabaseError")


def test_rejects_missing_database_url(monkeypatch):
    monkeypatch.delenv("DATABASE_URL", raising=False)
    monkeypatch.setenv(
        "TEST_DATABASE_URL",
        "postgresql+psycopg2://user:secret_password"
        "@db.example.com:5432/smart_canteen_test_phase7b",
    )

    with pytest.raises(InvalidTestDatabaseError) as exc:
        validate_test_database()

    message = str(exc.value)
    assert "DATABASE_URL is not set" in message
    assert "secret_password" not in message
    assert "postgresql+psycopg2://" not in message
    assert exc.value.__cause__ is None


def test_rejects_empty_database_url(monkeypatch):
    monkeypatch.setenv("DATABASE_URL", "")
    monkeypatch.setenv(
        "TEST_DATABASE_URL",
        "postgresql+psycopg2://user:secret_password"
        "@db.example.com:5432/smart_canteen_test_phase7b",
    )

    with pytest.raises(InvalidTestDatabaseError) as exc:
        validate_test_database()

    message = str(exc.value)
    assert "DATABASE_URL is not set" in message
    assert "secret_password" not in message
    assert "postgresql+psycopg2://" not in message
    assert exc.value.__cause__ is None


def test_rejects_malformed_url_without_leaking_or_chaining(monkeypatch):
    monkeypatch.setenv("TEST_DATABASE_URL", "::::not-a-url::::")

    with pytest.raises(InvalidTestDatabaseError) as exc:
        validate_test_database(project_url=PROJECT_URL)

    message = str(exc.value)
    assert "not a valid SQLAlchemy URL" in message
    assert "::::not-a-url::::" not in message
    assert exc.value.__cause__ is None


def test_conftest_validates_before_app_import_and_truncate():
    from pathlib import Path

    source = Path(__file__).with_name("conftest.py").read_text()
    guard_call = source.index("validate_test_database(")
    app_import = source.index("from app.main import app")
    truncate_position = source.index("TRUNCATE TABLE")

    assert guard_call < app_import
    assert guard_call < truncate_position