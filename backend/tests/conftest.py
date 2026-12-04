import os
from pathlib import Path

import pytest
from dotenv import load_dotenv
from sqlalchemy import create_engine, text
from sqlalchemy.engine import make_url
from sqlalchemy.orm import sessionmaker

# The test suite must never run against the project database. Derive a dedicated
# PostgreSQL test database from backend/.env and force it before importing app.
BASE_DIR = Path(__file__).resolve().parents[1]
load_dotenv(BASE_DIR / ".env")

_BASE_URL = make_url(os.environ["DATABASE_URL"])
assert _BASE_URL.database == "smart_canteen_db", (
    "Refusing to run tests: backend/.env must point at smart_canteen_db for "
    "the default test derivation."
)

TEST_DATABASE_URL = os.environ.get(
    "TEST_DATABASE_URL",
    _BASE_URL.set(database="smart_canteen_test_phase7b").render_as_string(
        hide_password=False
    ),
)
TEST_DB_NAME = make_url(TEST_DATABASE_URL).database or ""
assert "test" in TEST_DB_NAME, (
    "Refusing to run tests: TEST_DATABASE_URL must contain 'test' in its "
    "database name."
)
os.environ["DATABASE_URL"] = TEST_DATABASE_URL

from alembic import command  # noqa: E402
from alembic.config import Config  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import create_engine  # noqa: E402
from sqlalchemy.orm import sessionmaker  # noqa: E402

from app.core.database import Base, get_db  # noqa: E402
from app.main import app  # noqa: E402

engine = create_engine(TEST_DATABASE_URL, pool_pre_ping=True)
TestingSessionLocal = sessionmaker(
    bind=engine,
    autocommit=False,
    autoflush=False,
)


@pytest.fixture(scope="session")
def _database():
    """Ensure the isolated test database is at the current migration head."""

    command.upgrade(Config(str(BASE_DIR / "alembic.ini")), "head")
    yield engine


@pytest.fixture(autouse=True)
def _clean_database(_database):
    """Remove rows between tests. Only the dedicated test database is touched."""

    table_names = ", ".join(
        f'"{table.name}"' for table in Base.metadata.sorted_tables
    )
    with engine.begin() as connection:
        connection.execute(
            text(f"TRUNCATE TABLE {table_names} RESTART IDENTITY CASCADE")
        )
    yield


@pytest.fixture()
def client(_clean_database):
    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    try:
        with TestClient(app) as test_client:
            yield test_client
    finally:
        app.dependency_overrides.clear()