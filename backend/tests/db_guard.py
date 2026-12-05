"""Hard validation for the isolated PostgreSQL test database.

This module must be imported before ``app``, ``tests.helpers``, Alembic, or any
engine creation. ``conftest.py`` calls :func:`validate_test_database` at import
time so a misconfigured ``TEST_DATABASE_URL`` cannot trigger migrations or
TRUNCATE against the wrong database.

Only the test database name ``smart_canteen_test_phase7b`` is accepted. The
project database must remain ``smart_canteen_db`` and its driver must be
PostgreSQL.

The project and test URLs may share the same password, but a password is never
printed, returned in error messages, or included in :class:`TestDatabaseInfo`.
"""

from __future__ import annotations

import os
from dataclasses import dataclass

from sqlalchemy.engine import URL, make_url

PROJECT_DATABASE = "smart_canteen_db"
TEST_DATABASE = "smart_canteen_test_phase7b"
PROJECT_DB = PROJECT_DATABASE
TEST_DB = TEST_DATABASE
DEFAULT_POSTGRES_PORT = 5432


class InvalidTestDatabaseError(RuntimeError):
    """Raised when the configured test database is not the isolated test DB."""


@dataclass(frozen=True)
class TestDatabaseInfo:
    """Safe, non-secret summary of the validated test database."""

    driver: str
    host: str
    port: int
    username: str
    database: str


def _parse_url(value: str, variable: str) -> URL:
    if not value:
        raise InvalidTestDatabaseError(f"{variable} is required.")
    try:
        return make_url(value)
    except Exception:
        # Never include the URL or its password in the exception message or
        # chain the original parse error, whose text could contain the URL.
        raise InvalidTestDatabaseError(
            f"{variable} is not a valid SQLAlchemy URL."
        ) from None


def _postgres_comparison_url(url: URL) -> URL:
    """Normalise PostgreSQL defaults without mutating the original URL."""

    if url.drivername.split("+", 1)[0] != "postgresql":
        return url

    return url.set(
        host=url.host or "localhost",
        port=url.port or DEFAULT_POSTGRES_PORT,
    )


def validate_test_database(
    project_url: str | None = None,
    test_url: str | None = None,
) -> TestDatabaseInfo:
    """Validate the isolated test database and force ``DATABASE_URL`` to it.

    ``project_url`` defaults to ``DATABASE_URL``. ``test_url`` defaults to
    ``TEST_DATABASE_URL`` if set, otherwise it is derived from the project URL
    by replacing only the database name.
    """

    project_raw = project_url or os.environ.get("DATABASE_URL")
    if not project_raw:
        raise InvalidTestDatabaseError("DATABASE_URL is not set.")

    project: URL = _parse_url(project_raw, "DATABASE_URL")
    if project.drivername.split("+", 1)[0] != "postgresql":
        raise InvalidTestDatabaseError(
            "Refusing to run tests: DATABASE_URL driver must be PostgreSQL."
        )

    if project.database != PROJECT_DATABASE:
        raise InvalidTestDatabaseError(
            "Refusing to run tests: DATABASE_URL database must be "
            f"{PROJECT_DATABASE!r}; got {project.database!r}."
        )

    if test_url is None:
        explicit_test_url = os.environ.get("TEST_DATABASE_URL")
        if explicit_test_url:
            test = _parse_url(explicit_test_url, "TEST_DATABASE_URL")
        else:
            test = project.set(database=TEST_DATABASE)
    else:
        test: URL = _parse_url(test_url, "TEST_DATABASE_URL")

    # Check equality before the exact test-DB name so a test URL pointing at
    # the project database reports the specific conflict instead of the generic
    # "wrong test database name" message. Without this, the equality branch was
    # unreachable because the exact-name check ran first.
    if test.database == project.database:
        raise InvalidTestDatabaseError(
            "Refusing to run tests: the test database must differ from the "
            "project database."
        )

    if test.database != TEST_DATABASE:
        raise InvalidTestDatabaseError(
            "Refusing to run tests: TEST_DATABASE_URL database must be exactly "
            f"{TEST_DATABASE!r}; got {test.database!r}."
        )

    if test.drivername != project.drivername:
        raise InvalidTestDatabaseError(
            "Refusing to run tests: TEST_DATABASE_URL driver must match "
            "DATABASE_URL driver."
        )

    project_cmp: URL = _postgres_comparison_url(project)
    test_cmp: URL = _postgres_comparison_url(test)

    for field in ("host", "port", "username"):
        expected = getattr(project_cmp, field)
        actual = getattr(test_cmp, field)
        if expected != actual:
            raise InvalidTestDatabaseError(
                "Refusing to run tests: TEST_DATABASE_URL "
                f"{field} must match DATABASE_URL ({expected!r}); got {actual!r}."
            )

    # The application and test helpers read DATABASE_URL at import time. Point
    # them at the validated test database without logging the URL or password.
    os.environ["DATABASE_URL"] = test.render_as_string(hide_password=False)

    return TestDatabaseInfo(
        driver=test.drivername,
        host=test.host or "",
        port=test.port or 0,
        username=test.username or "",
        database=test.database,
    )