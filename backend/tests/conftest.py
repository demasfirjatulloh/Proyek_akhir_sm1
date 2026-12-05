from pathlib import Path
from uuid import uuid4

import pytest
from dotenv import load_dotenv
from sqlalchemy import text

# The test suite must never run against the project database. Validate and
# force the dedicated test database BEFORE importing app, creating an engine,
# running Alembic, or truncating any table.
BASE_DIR = Path(__file__).resolve().parents[1]
load_dotenv(BASE_DIR / ".env")

from db_guard import validate_test_database  # noqa: E402

# The guard reads and validates DATABASE_URL internally. conftest does not
# access os.environ["DATABASE_URL"] before validation.
_TEST_DATABASE = validate_test_database()
assert _TEST_DATABASE.database == "smart_canteen_test_phase7b"

from alembic import command  # noqa: E402
from alembic.config import Config  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app.core.database import Base, get_db  # noqa: E402
from app.main import app  # noqa: E402
from helpers import (  # noqa: E402
    TestingSessionLocal,
    auth,
    create_menu,
    create_tenant,
    engine,
    login,
    make_user,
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


# ---------------------------------------------------------------------------
# Domain fixtures shared by the API test modules
# ---------------------------------------------------------------------------


@pytest.fixture
def admin(client):
    user = make_user(f"admin-{uuid4().hex[:8]}@example.com", "ADMIN")
    return {**user, "token": login(client, user["email"])}


@pytest.fixture
def merchant_a(client):
    user = make_user(f"merchant-a-{uuid4().hex[:8]}@example.com", "MERCHANT")
    return {**user, "token": login(client, user["email"])}


@pytest.fixture
def merchant_b(client):
    user = make_user(f"merchant-b-{uuid4().hex[:8]}@example.com", "MERCHANT")
    return {**user, "token": login(client, user["email"])}


@pytest.fixture
def student(client):
    user = make_user(f"student-{uuid4().hex[:8]}@example.com", "STUDENT")
    return {**user, "token": login(client, user["email"])}


@pytest.fixture
def other_student(client):
    user = make_user(
        f"other-student-{uuid4().hex[:8]}@example.com",
        "STUDENT",
    )
    return {**user, "token": login(client, user["email"])}


@pytest.fixture
def category(client, admin):
    response = client.post(
        "/api/v1/categories/",
        json={"name": f"Makanan-{uuid4().hex[:4]}"},
        headers=auth(admin["token"]),
    )
    assert response.status_code == 201, response.text
    return response.json()


@pytest.fixture
def tenant_a(client, merchant_a, category):
    return create_tenant(
        client,
        merchant_a["token"],
        f"Kantin A-{uuid4().hex[:4]}",
    )


@pytest.fixture
def menu_a(client, merchant_a, tenant_a, category):
    return create_menu(
        client,
        merchant_a["token"],
        tenant_a["id"],
        category["id"],
        "Nasi Goreng",
        "25000.00",
    )


@pytest.fixture
def tenant_b(client, merchant_b, category):
    return create_tenant(
        client,
        merchant_b["token"],
        f"Kantin B-{uuid4().hex[:4]}",
    )


@pytest.fixture
def menu_b(client, merchant_b, tenant_b, category):
    return create_menu(
        client,
        merchant_b["token"],
        tenant_b["id"],
        category["id"],
        "Mie Goreng",
        "30000.00",
    )