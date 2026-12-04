from decimal import Decimal
from uuid import uuid4

import pytest

from app.models.models import OrderStatusEnum, PaymentStatusEnum
from helpers import (
    PASSWORD,
    auth,
    checkout,
    confirm_cash,
    confirm_qris,
    create_menu,
    create_tenant,
    db_history,
    db_order,
    db_payment,
    make_order,
    make_user,
    login,
    set_menu_available,
    status_value,
)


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
    user = make_user(f"other-student-{uuid4().hex[:8]}@example.com", "STUDENT")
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


# ---------------------------------------------------------------------------
# AUTH
# ---------------------------------------------------------------------------


def test_register_forces_student_and_blocks_role_injection(client):
    response = client.post(
        "/api/v1/auth/register",
        json={
            "name": "Student Baru",
            "email": "student-new@example.com",
            "password": PASSWORD,
        },
    )
    assert response.status_code == 201, response.text
    assert response.json()["role"] == "STUDENT"

    injected = client.post(
        "/api/v1/auth/register",
        json={
            "name": "Admin Baru",
            "email": "admin-new@example.com",
            "password": PASSWORD,
            "role": "ADMIN",
        },
    )
    assert injected.status_code == 422


def test_login_success_and_failure(client):
    user = make_user("login-test@example.com", "STUDENT")
    token = login(client, user["email"])
    assert token

    failed = client.post(
        "/api/v1/auth/login",
        json={"email": user["email"], "password": "wrong-password"},
    )
    assert failed.status_code == 401


def test_protected_endpoints_require_valid_token(client):
    assert client.get("/api/v1/orders/").status_code == 401
    assert (
        client.get(
            "/api/v1/orders/",
            headers=auth("not-a-valid-token"),
        ).status_code
        == 401
    )


# ---------------------------------------------------------------------------
# CHECKOUT
# ---------------------------------------------------------------------------


def test_checkout_cash_uses_database_price_snapshot(
    client,
    student,
    tenant_a,
    menu_a,
):
    response = checkout(
        client,
        student["token"],
        tenant_a["id"],
        [
            {"menu_item_id": menu_a["id"], "quantity": 2},
            {"menu_item_id": menu_a["id"], "quantity": 1},
        ],
    )
    assert response.status_code == 201, response.text
    data = response.json()

    assert data["status"] == "PENDING_PAYMENT"
    assert data["payment"]["method"] == "CASH"
    assert data["payment"]["status"] == "PENDING"
    assert Decimal(data["total_amount"]) == Decimal("75000.00")
    assert len(data["items"]) == 2
    assert all(
        Decimal(item["price"]) == Decimal("25000.00")
        for item in data["items"]
    )


def test_checkout_qris(client, student, tenant_a, menu_a):
    response = checkout(
        client,
        student["token"],
        tenant_a["id"],
        [{"menu_item_id": menu_a["id"], "quantity": 1}],
        method="QRIS",
    )
    assert response.status_code == 201, response.text
    data = response.json()
    assert data["payment"]["method"] == "QRIS"
    assert data["payment"]["status"] == "PENDING"


def test_checkout_tenant_not_found(client, student):
    response = checkout(
        client,
        student["token"],
        999999,
        [{"menu_item_id": 1, "quantity": 1}],
    )
    assert response.status_code == 404


def test_checkout_inactive_tenant(
    client,
    merchant_a,
    category,
    student,
):
    tenant = create_tenant(
        client,
        merchant_a["token"],
        f"Kantin Inactive-{uuid4().hex[:4]}",
    )
    menu = create_menu(
        client,
        merchant_a["token"],
        tenant["id"],
        category["id"],
        "Teh Manis",
        "5000.00",
    )
    patch = client.patch(
        f"/api/v1/tenants/{tenant['id']}/",
        json={"is_active": False},
        headers=auth(merchant_a["token"]),
    )
    assert patch.status_code == 200, patch.text

    response = checkout(
        client,
        student["token"],
        tenant["id"],
        [{"menu_item_id": menu["id"], "quantity": 1}],
    )
    assert response.status_code == 400


def test_checkout_menu_not_found(client, student, tenant_a):
    response = checkout(
        client,
        student["token"],
        tenant_a["id"],
        [{"menu_item_id": 999999, "quantity": 1}],
    )
    assert response.status_code == 400


def test_checkout_menu_from_other_tenant(
    client,
    student,
    tenant_a,
    menu_b,
):
    response = checkout(
        client,
        student["token"],
        tenant_a["id"],
        [{"menu_item_id": menu_b["id"], "quantity": 1}],
    )
    assert response.status_code == 400


def test_checkout_menu_unavailable(client, student, tenant_a, menu_a):
    set_menu_available(menu_a["id"], False)
    response = checkout(
        client,
        student["token"],
        tenant_a["id"],
        [{"menu_item_id": menu_a["id"], "quantity": 1}],
    )
    assert response.status_code == 400


def test_checkout_empty_cart_rejected(client, student, tenant_a):
    response = client.post(
        "/api/v1/checkout/",
        json={"tenant_id": tenant_a["id"], "cart_items": []},
        headers=auth(student["token"]),
    )
    assert response.status_code == 422


def test_checkout_zero_quantity_rejected(client, student, tenant_a, menu_a):
    response = checkout(
        client,
        student["token"],
        tenant_a["id"],
        [{"menu_item_id": menu_a["id"], "quantity": 0}],
    )
    assert response.status_code == 422


def test_checkout_preorder_missing_schedule(
    client,
    student,
    tenant_a,
    menu_a,
):
    response = checkout(
        client,
        student["token"],
        tenant_a["id"],
        [{"menu_item_id": menu_a["id"], "quantity": 1}],
        order_type="PRE_ORDER",
    )
    assert response.status_code == 400


def test_checkout_preorder_past_schedule(
    client,
    student,
    tenant_a,
    menu_a,
):
    response = checkout(
        client,
        student["token"],
        tenant_a["id"],
        [{"menu_item_id": menu_a["id"], "quantity": 1}],
        order_type="PRE_ORDER",
        scheduled_pickup_at="2020-01-01T00:00:00",
    )
    assert response.status_code == 400


def test_checkout_instant_with_schedule_rejected(
    client,
    student,
    tenant_a,
    menu_a,
):
    response = checkout(
        client,
        student["token"],
        tenant_a["id"],
        [{"menu_item_id": menu_a["id"], "quantity": 1}],
        order_type="INSTANT",
        scheduled_pickup_at="2030-01-01T00:00:00",
    )
    assert response.status_code == 400


# ---------------------------------------------------------------------------
# PAYMENT CONFIRMATION
# ---------------------------------------------------------------------------


def test_qris_confirm_by_owner(client, student, tenant_a, menu_a):
    order = make_order(
        client,
        student,
        tenant_a["id"],
        menu_a["id"],
        method="QRIS",
    )

    response = confirm_qris(client, order["id"], student["token"])
    assert response.status_code == 200, response.text
    data = response.json()

    assert data["status"] == "PAID"
    assert data["payment"]["status"] == "SUCCESS"
    assert [
        status_value(history.status)
        for history in db_history(order["id"])
    ] == ["PENDING_PAYMENT", "PAID"]


def test_qris_confirm_by_other_student_rejected(
    client,
    student,
    other_student,
    tenant_a,
    menu_a,
):
    order = make_order(
        client,
        student,
        tenant_a["id"],
        menu_a["id"],
        method="QRIS",
    )

    response = confirm_qris(client, order["id"], other_student["token"])
    assert response.status_code == 403
    assert db_order(order["id"]).status == OrderStatusEnum.PENDING_PAYMENT
    assert db_payment(order["id"]).status == PaymentStatusEnum.PENDING


def test_qris_confirm_by_merchant_rejected(
    client,
    student,
    merchant_a,
    tenant_a,
    menu_a,
):
    order = make_order(
        client,
        student,
        tenant_a["id"],
        menu_a["id"],
        method="QRIS",
    )

    response = confirm_qris(client, order["id"], merchant_a["token"])
    assert response.status_code == 403
    assert db_order(order["id"]).status == OrderStatusEnum.PENDING_PAYMENT


def test_qris_confirm_by_admin_rejected(
    client,
    student,
    admin,
    tenant_a,
    menu_a,
):
    order = make_order(
        client,
        student,
        tenant_a["id"],
        menu_a["id"],
        method="QRIS",
    )

    response = confirm_qris(client, order["id"], admin["token"])
    assert response.status_code == 403


def test_qris_confirm_on_cash_order_rejected(
    client,
    student,
    merchant_a,
    tenant_a,
    menu_a,
):
    order = make_order(
        client,
        student,
        tenant_a["id"],
        menu_a["id"],
        method="CASH",
    )

    response = confirm_qris(client, order["id"], student["token"])
    assert response.status_code == 400
    assert db_payment(order["id"]).status == PaymentStatusEnum.PENDING


def test_qris_confirm_duplicate_rejected(
    client,
    student,
    tenant_a,
    menu_a,
):
    order = make_order(
        client,
        student,
        tenant_a["id"],
        menu_a["id"],
        method="QRIS",
    )

    first = confirm_qris(client, order["id"], student["token"])
    assert first.status_code == 200, first.text

    second = confirm_qris(client, order["id"], student["token"])
    assert second.status_code == 409
    assert db_order(order["id"]).status == OrderStatusEnum.PAID
    assert db_payment(order["id"]).status == PaymentStatusEnum.SUCCESS
    assert (
        sum(
            1
            for history in db_history(order["id"])
            if status_value(history.status) == "PAID"
        )
        == 1
    )


def test_cash_confirm_by_owner_merchant(
    client,
    student,
    merchant_a,
    tenant_a,
    menu_a,
):
    order = make_order(
        client,
        student,
        tenant_a["id"],
        menu_a["id"],
        method="CASH",
    )

    response = confirm_cash(client, order["id"], merchant_a["token"])
    assert response.status_code == 200, response.text
    data = response.json()

    assert data["status"] == "PAID"
    assert data["payment"]["status"] == "SUCCESS"
    assert [
        status_value(history.status)
        for history in db_history(order["id"])
    ] == ["PENDING_PAYMENT", "PAID"]


def test_cash_confirm_by_other_merchant_rejected(
    client,
    student,
    merchant_b,
    tenant_a,
    menu_a,
):
    order = make_order(
        client,
        student,
        tenant_a["id"],
        menu_a["id"],
        method="CASH",
    )

    response = confirm_cash(client, order["id"], merchant_b["token"])
    assert response.status_code == 403
    assert db_order(order["id"]).status == OrderStatusEnum.PENDING_PAYMENT
    assert db_payment(order["id"]).status == PaymentStatusEnum.PENDING


def test_cash_confirm_by_student_rejected(
    client,
    student,
    tenant_a,
    menu_a,
):
    order = make_order(
        client,
        student,
        tenant_a["id"],
        menu_a["id"],
        method="CASH",
    )

    response = confirm_cash(client, order["id"], student["token"])
    assert response.status_code == 403
    assert db_order(order["id"]).status == OrderStatusEnum.PENDING_PAYMENT


def test_cash_confirm_duplicate_rejected(
    client,
    student,
    merchant_a,
    tenant_a,
    menu_a,
):
    order = make_order(
        client,
        student,
        tenant_a["id"],
        menu_a["id"],
        method="CASH",
    )

    first = confirm_cash(client, order["id"], merchant_a["token"])
    assert first.status_code == 200, first.text

    second = confirm_cash(client, order["id"], merchant_a["token"])
    assert second.status_code == 409
    assert db_order(order["id"]).status == OrderStatusEnum.PAID
    assert db_payment(order["id"]).status == PaymentStatusEnum.SUCCESS


def test_cash_confirm_on_qris_order_rejected(
    client,
    student,
    merchant_a,
    tenant_a,
    menu_a,
):
    order = make_order(
        client,
        student,
        tenant_a["id"],
        menu_a["id"],
        method="QRIS",
    )

    response = confirm_cash(client, order["id"], merchant_a["token"])
    assert response.status_code == 400
    assert db_payment(order["id"]).status == PaymentStatusEnum.PENDING


def test_cash_confirm_nonexistent_order_rejected(client, merchant_a):
    response = confirm_cash(client, 999999, merchant_a["token"])
    assert response.status_code == 404