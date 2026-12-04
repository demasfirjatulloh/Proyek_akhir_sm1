from datetime import datetime, timedelta, timezone

import pytest
from pydantic import ValidationError

from app.models.models import OrderTypeEnum, PaymentMethodEnum
from app.schemas.auth import UserCreate
from app.schemas.order import CheckoutItem, CheckoutRequest

PASSWORD = "Str0ngPass!123"


def test_checkout_defaults_to_cash_instant():
    request = CheckoutRequest(
        tenant_id=1,
        cart_items=[{"menu_item_id": 1, "quantity": 1}],
    )

    assert request.order_type == OrderTypeEnum.INSTANT
    assert request.payment_method == PaymentMethodEnum.CASH
    assert request.scheduled_pickup_at is None


def test_checkout_accepts_qris_and_preorder_schedule():
    request = CheckoutRequest(
        tenant_id=1,
        order_type=OrderTypeEnum.PRE_ORDER,
        payment_method=PaymentMethodEnum.QRIS,
        scheduled_pickup_at=datetime.now(timezone.utc) + timedelta(days=1),
        cart_items=[CheckoutItem(menu_item_id=1, quantity=2)],
    )

    assert request.payment_method == PaymentMethodEnum.QRIS
    assert request.scheduled_pickup_at is not None


def test_checkout_rejects_empty_cart():
    with pytest.raises(ValidationError):
        CheckoutRequest(tenant_id=1, cart_items=[])


@pytest.mark.parametrize(
    "item",
    [
        {"menu_item_id": 0, "quantity": 1},
        {"menu_item_id": -1, "quantity": 1},
        {"menu_item_id": 1, "quantity": 0},
        {"menu_item_id": 1, "quantity": -2},
    ],
)
def test_checkout_rejects_invalid_ids_and_quantities(item):
    with pytest.raises(ValidationError):
        CheckoutRequest(tenant_id=1, cart_items=[item])


def test_checkout_rejects_overlong_notes():
    with pytest.raises(ValidationError):
        CheckoutRequest(
            tenant_id=1,
            cart_items=[
                {"menu_item_id": 1, "quantity": 1, "notes": "x" * 501}
            ],
        )


def test_user_create_blocks_role_injection_and_oversized_password():
    with pytest.raises(ValidationError):
        UserCreate(
            name="Admin",
            email="admin@example.com",
            password=PASSWORD,
            role="ADMIN",
        )

    with pytest.raises(ValidationError):
        UserCreate(
            name="Student",
            email="student@example.com",
            password="p" * 73,
        )


def test_user_create_accepts_exactly_72_bytes():
    user = UserCreate(
        name="Student",
        email="student@example.com",
        password="p" * 72,
    )
    assert len(user.password.encode("utf-8")) == 72