"""Shared helpers for the isolated Phase 7B integration tests.

The module intentionally uses the same PostgreSQL test database selected by
``tests/conftest.py``. It never falls back to the project database.
"""

import os
from decimal import Decimal
from uuid import uuid4

from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker, selectinload

from app.core.security import get_password_hash
from app.models.models import (
    MenuItem,
    Order,
    OrderStatusHistory,
    Payment,
    RoleEnum,
    User,
)

PASSWORD = "Str0ngPass!123"

TEST_DATABASE_URL = os.environ.get("DATABASE_URL")
if not TEST_DATABASE_URL:
    raise RuntimeError(
        "DATABASE_URL is not set. Run pytest through tests/conftest.py so the "
        "isolated test database is selected first."
    )

engine = create_engine(TEST_DATABASE_URL, pool_pre_ping=True)
TestingSessionLocal = sessionmaker(
    bind=engine,
    autocommit=False,
    autoflush=False,
)


def make_user(email: str, role: str, password: str = PASSWORD) -> dict:
    with TestingSessionLocal() as db:
        user = User(
            name=email.split("@")[0],
            email=email,
            hashed_password=get_password_hash(password),
            role=RoleEnum[role],
        )
        db.add(user)
        db.commit()
        db.refresh(user)
        return {
            "id": user.id,
            "email": user.email,
            "password": password,
            "role": user.role.value,
        }


def login(client, email: str, password: str = PASSWORD) -> str:
    response = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": password},
    )
    assert response.status_code == 200, response.text
    return response.json()["access_token"]


def auth(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


def create_tenant(client, token: str, name: str) -> dict:
    response = client.post(
        "/api/v1/tenants/",
        json={"name": name, "description": "Test tenant"},
        headers=auth(token),
    )
    assert response.status_code == 201, response.text
    return response.json()


def create_menu(
    client,
    token: str,
    tenant_id: int,
    category_id: int,
    name: str,
    price: str = "25000.00",
) -> dict:
    response = client.post(
        f"/api/v1/tenants/{tenant_id}/menu",
        json={
            "name": name,
            "category_id": category_id,
            "price": price,
            "image_url": None,
        },
        headers=auth(token),
    )
    assert response.status_code == 201, response.text
    return response.json()


def set_menu_available(menu_id: int, available: bool) -> None:
    with TestingSessionLocal() as db:
        item = db.get(MenuItem, menu_id)
        assert item is not None
        setattr(item, "is_available", available)
        db.commit()


def set_menu_price(menu_id: int, price: str) -> None:
    with TestingSessionLocal() as db:
        item = db.get(MenuItem, menu_id)
        assert item is not None
        item.price = Decimal(price)
        db.commit()


def force_order_status(order_id: int, status) -> None:
    with TestingSessionLocal() as db:
        order = db.get(Order, order_id)
        assert order is not None
        order.status = status
        db.commit()


def force_payment_status(order_id: int, status) -> None:
    with TestingSessionLocal() as db:
        payment = (
            db.query(Payment)
            .filter(Payment.order_id == order_id)
            .one()
        )
        payment.status = status
        db.commit()


def checkout(
    client,
    token: str,
    tenant_id: int,
    items: list[dict],
    *,
    method: str = "CASH",
    order_type: str = "INSTANT",
    scheduled_pickup_at: str | None = None,
):
    payload = {
        "tenant_id": tenant_id,
        "order_type": order_type,
        "payment_method": method,
        "cart_items": items,
    }
    if scheduled_pickup_at is not None:
        payload["scheduled_pickup_at"] = scheduled_pickup_at
    return client.post(
        "/api/v1/checkout/",
        json=payload,
        headers=auth(token),
    )


def make_order(
    client,
    student: dict,
    tenant_id: int,
    menu_id: int,
    *,
    quantity: int = 1,
    method: str = "CASH",
):
    response = checkout(
        client,
        student["token"],
        tenant_id,
        [{"menu_item_id": menu_id, "quantity": quantity}],
        method=method,
    )
    assert response.status_code == 201, response.text
    return response.json()


def confirm_qris(client, order_id: int, token: str):
    return client.post(
        f"/api/v1/orders/{order_id}/payments/qris/confirm/",
        headers=auth(token),
    )


def confirm_cash(client, order_id: int, token: str):
    return client.post(
        f"/api/v1/orders/{order_id}/payments/cash/confirm/",
        headers=auth(token),
    )


def db_order(order_id: int) -> Order:
    with TestingSessionLocal() as db:
        statement = (
            select(Order)
            .options(selectinload(Order.payment))
            .where(Order.id == order_id)
        )
        return db.execute(statement).scalar_one()


def db_payment(order_id: int) -> Payment:
    with TestingSessionLocal() as db:
        return (
            db.query(Payment)
            .filter(Payment.order_id == order_id)
            .one()
        )


def db_history(order_id: int) -> list[OrderStatusHistory]:
    with TestingSessionLocal() as db:
        return (
            db.query(OrderStatusHistory)
            .filter(OrderStatusHistory.order_id == order_id)
            .order_by(OrderStatusHistory.id)
            .all()
        )


def status_value(status) -> str:
    return status.value if hasattr(status, "value") else str(status)