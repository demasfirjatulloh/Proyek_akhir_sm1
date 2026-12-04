from decimal import Decimal

from app.models.models import OrderStatusEnum
from helpers import (
    auth,
    checkout,
    create_tenant,
    db_order,
    make_order,
)


def accept(client, order_id: int, token: str):
    return client.post(
        f"/api/v1/orders/{order_id}/accept/",
        headers=auth(token),
    )


def test_admin_cannot_duplicate_tenant_name(
    client,
    admin,
    merchant_a,
    tenant_a,
):
    duplicate = create_tenant(
        client,
        merchant_a["token"],
        "Kantin Duplikat",
    )

    response = client.patch(
        f"/api/v1/tenants/{tenant_a['id']}/",
        json={"name": duplicate["name"]},
        headers=auth(admin["token"]),
    )
    assert response.status_code == 400


def test_merchant_cannot_duplicate_own_tenant_name(
    client,
    merchant_a,
    tenant_a,
):
    duplicate = create_tenant(
        client,
        merchant_a["token"],
        "Kantin Duplikat",
    )

    response = client.patch(
        f"/api/v1/tenants/{tenant_a['id']}/",
        json={"name": duplicate["name"]},
        headers=auth(merchant_a["token"]),
    )
    assert response.status_code == 400


def test_checkout_ignores_client_supplied_price(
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
            {
                "menu_item_id": menu_a["id"],
                "quantity": 2,
                "unit_price": 1,
            }
        ],
    )
    assert response.status_code == 201, response.text
    assert Decimal(response.json()["total_amount"]) == Decimal("50000.00")


def test_accept_before_payment_is_rejected(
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

    response = accept(client, order["id"], merchant_a["token"])
    assert response.status_code == 400
    assert db_order(order["id"]).status == OrderStatusEnum.PENDING_PAYMENT