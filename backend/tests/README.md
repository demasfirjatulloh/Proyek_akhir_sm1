# Phase 7B test suite

The automated suite is an isolated API/integration suite. It runs against a
dedicated PostgreSQL database and never mutates `smart_canteen_db`.

## Prerequisites

- PostgreSQL running on the host configured in `backend/.env`
- The project dependencies installed:

```bash
cd backend
venv\Scripts\python.exe -m pip install -r requirements-dev.txt
```

- A dedicated test database. The default name used by the suite is
  `smart_canteen_test_phase7b`. Create it once, for example:

```bash
createdb -U postgres smart_canteen_test_phase7b
```

`tests/conftest.py` runs `alembic upgrade head` against the test database
automatically, so the application schema is always current before tests run.

## Run

From `backend/`:

```bash
venv\Scripts\python.exe -m pytest -q
```

Optional coverage:

```bash
venv\Scripts\python.exe -m pytest --cov=app --cov-report=term-missing
```

## Database safety

`tests/conftest.py`:

1. Reads `DATABASE_URL` from `backend/.env` and verifies it is the project
   database `smart_canteen_db`.
2. Validates that the only allowed test database name is exactly
   `smart_canteen_test_phase7b`. A name that merely contains `test` is rejected.
3. If `TEST_DATABASE_URL` is provided, validates its driver, host, port, and
   username against the project configuration, and requires its database name
   to be exactly `smart_canteen_test_phase7b`.
4. Runs the validation before importing `app`, creating an engine, running
   Alembic, or truncating any table.
5. Forces `DATABASE_URL` to the validated test database before app/helpers are
   imported. The URL and password are never printed.
6. Runs Alembic only against the test database.
7. Truncates application tables only on the test database before each test.
8. Overrides `get_db` with a test-session factory for the FastAPI app.

The suite does not use the production/project database for writes, and it does
not call `drop_database` or drop tables on the project database.

## What is covered

- Auth registration, role injection rejection, login success/failure, and
  protected endpoints.
- Checkout validation, database price snapshots, tenant/menu availability,
  pre-order rules, and CASH/QRIS payment creation.
- QRIS owner-only confirmation, duplicate rejection, CASH merchant-owner
  confirmation, cross-tenant/role rejection, and duplicate rejection.
- Order lifecycle: `PENDING_PAYMENT -> PAID -> ACCEPTED -> PREPARING ->
  READY -> COMPLETED`, illegal transitions, ownership checks, admin access,
  and cancellation rules.
- Cancellation: `PENDING_PAYMENT` is student-only and requires a PENDING
  payment (then payment becomes FAILED); `PAID`/`ACCEPTED`/`PREPARING`
  requires merchant/tenant-owner or ADMIN, a SUCCESS payment, and an explicit
  `{"confirm": true}` body. Paid cancellation keeps `SUCCESS` and records that
  refund still needs manual follow-up. `READY`/`COMPLETED` cannot be cancelled.
- Cancellation regression: other-student, other-tenant, missing payment,
  inconsistent order/payment status, repeated cancellation, and no-partial-
  change checks.
- Strict test-database guard: exact test DB name, project DB rejection, driver/
  host/port/username matching, no URL/password leakage, and guard-before-app/
  migrate/truncate ordering.
- Regression tests for tenant duplicate-name validation, client-supplied price
  rejection, and acceptance before payment.
- Mock-DB unit tests for order access control.

## Legacy scripts

`backend/fase5_tests.py` and `backend/fase6_tests.py` are older live HTTP
integration scripts. They mutate the database and are not part of the pytest
suite. Do not run them against `smart_canteen_db`; use the isolated suite
above instead.