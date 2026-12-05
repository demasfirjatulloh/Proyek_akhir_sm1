from app.models.models import OrderStatusEnum, PaymentStatusEnum
from helpers import (
    auth,
    confirm_cash,
    db_history,
    db_order,
    force_order_status,
    force_payment_status,
    make_order,
    status_value,
)


def accept(client, order_id: int, token: str):
    return client.post(
        f"/api/v1/orders/{order_id}/accept/",
        headers=auth(token),
    )


def prepare(client, order_id: int, token: str):
    return client.post(
        f"/api/v1/orders/{order_id}/preparing/",
        headers=auth(token),
    )


def ready(client, order_id: int, token: str):
    return client.post(
        f"/api/v1/orders/{order_id}/ready/",
        headers=auth(token),
    )


def complete(client, order_id: int, token: str):
    return client.post(
        f"/api/v1/orders/{order_id}/complete/",
        headers=auth(token),
    )


def cancel(client, order_id: int, token: str, body=None):
    kwargs = {"headers": auth(token)}
    if body is not None:
        kwargs["json"] = body
    return client.post(
        f"/api/v1/orders/{order_id}/cancel/",
        **kwargs,
    )


def history_statuses(order_id: int) -> list[str]:
    return [status_value(item.status) for item in db_history(order_id)]


def test_accept_requires_paid_order(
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


def test_full_order_lifecycle_happy_path(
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

    assert confirm_cash(client, order["id"], merchant_a["token"]).status_code == 200
    assert accept(client, order["id"], merchant_a["token"]).status_code == 200
    assert prepare(client, order["id"], merchant_a["token"]).status_code == 200
    assert ready(client, order["id"], merchant_a["token"]).status_code == 200
    assert complete(client, order["id"], merchant_a["token"]).status_code == 200

    assert db_order(order["id"]).status == OrderStatusEnum.COMPLETED
    assert db_order(order["id"]).payment.status == PaymentStatusEnum.SUCCESS
    assert history_statuses(order["id"]) == [
        "PENDING_PAYMENT",
        "PAID",
        "ACCEPTED",
        "PREPARING",
        "READY",
        "COMPLETED",
    ]


def test_illegal_lifecycle_transitions_are_rejected(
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

    # Must be paid before acceptance.
    assert confirm_cash(client, order["id"], merchant_a["token"]).status_code == 200

    # Cannot prepare before accepting.
    assert prepare(client, order["id"], merchant_a["token"]).status_code == 400

    # Accept once, then reject duplicate acceptance.
    assert accept(client, order["id"], merchant_a["token"]).status_code == 200
    assert accept(client, order["id"], merchant_a["token"]).status_code == 400

    # Cannot mark ready before preparing.
    assert ready(client, order["id"], merchant_a["token"]).status_code == 400

    assert prepare(client, order["id"], merchant_a["token"]).status_code == 200

    # Cannot complete before ready.
    assert complete(client, order["id"], merchant_a["token"]).status_code == 400

    assert ready(client, order["id"], merchant_a["token"]).status_code == 200
    assert complete(client, order["id"], merchant_a["token"]).status_code == 200
    assert db_order(order["id"]).status == OrderStatusEnum.COMPLETED


def test_other_merchant_cannot_manage_order(
    client,
    student,
    merchant_a,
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
    assert confirm_cash(client, order["id"], merchant_a["token"]).status_code == 200

    assert accept(client, order["id"], merchant_b["token"]).status_code == 403
    assert prepare(client, order["id"], merchant_b["token"]).status_code == 403
    assert ready(client, order["id"], merchant_b["token"]).status_code == 403
    assert complete(client, order["id"], merchant_b["token"]).status_code == 403
    assert cancel(client, order["id"], merchant_b["token"]).status_code == 403

    assert db_order(order["id"]).status == OrderStatusEnum.PAID


def test_student_cannot_manage_order(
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
    assert confirm_cash(client, order["id"], merchant_a["token"]).status_code == 200

    assert accept(client, order["id"], student["token"]).status_code == 403
    assert prepare(client, order["id"], student["token"]).status_code == 403
    assert ready(client, order["id"], student["token"]).status_code == 403
    assert complete(client, order["id"], student["token"]).status_code == 403

    assert db_order(order["id"]).status == OrderStatusEnum.PAID


def test_admin_can_manage_order(
    client,
    student,
    admin,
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
    assert confirm_cash(client, order["id"], merchant_a["token"]).status_code == 200

    assert accept(client, order["id"], admin["token"]).status_code == 200
    assert prepare(client, order["id"], admin["token"]).status_code == 200
    assert ready(client, order["id"], admin["token"]).status_code == 200
    assert complete(client, order["id"], admin["token"]).status_code == 200

    assert db_order(order["id"]).status == OrderStatusEnum.COMPLETED


def test_student_can_cancel_pending_order(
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

    response = cancel(client, order["id"], student["token"])
    assert response.status_code == 200, response.text
    data = response.json()
    assert data["status"] == "CANCELLED"
    assert data["payment"]["status"] == "FAILED"
    assert history_statuses(order["id"]) == ["PENDING_PAYMENT", "CANCELLED"]

    assert cancel(client, order["id"], student["token"]).status_code == 400


def test_student_cannot_cancel_paid_order(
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
    assert confirm_cash(client, order["id"], merchant_a["token"]).status_code == 200

    response = cancel(client, order["id"], student["token"])
    assert response.status_code == 403
    assert db_order(order["id"]).status == OrderStatusEnum.PAID
    assert db_order(order["id"]).payment.status == PaymentStatusEnum.SUCCESS


def test_merchant_can_cancel_paid_order(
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
    assert confirm_cash(client, order["id"], merchant_a["token"]).status_code == 200

    response = cancel(
        client,
        order["id"],
        merchant_a["token"],
        {"confirm": True},
    )
    assert response.status_code == 200, response.text
    data = response.json()
    assert data["status"] == "CANCELLED"
    # Payment history is not refunded by this MVP cancellation.
    assert data["payment"]["status"] == "SUCCESS"
    assert "refund" in (db_history(order["id"])[-1].notes or "").lower()


def test_merchant_can_cancel_accepted_or_preparing_order(
    client,
    student,
    merchant_a,
    tenant_a,
    menu_a,
):
    accepted_order = make_order(
        client,
        student,
        tenant_a["id"],
        menu_a["id"],
        method="CASH",
    )
    assert confirm_cash(client, accepted_order["id"], merchant_a["token"]).status_code == 200
    assert accept(client, accepted_order["id"], merchant_a["token"]).status_code == 200
    assert cancel(
        client,
        accepted_order["id"],
        merchant_a["token"],
        {"confirm": True},
    ).status_code == 200
    assert db_order(accepted_order["id"]).status == OrderStatusEnum.CANCELLED

    preparing_order = make_order(
        client,
        student,
        tenant_a["id"],
        menu_a["id"],
        method="CASH",
    )
    assert confirm_cash(client, preparing_order["id"], merchant_a["token"]).status_code == 200
    assert accept(client, preparing_order["id"], merchant_a["token"]).status_code == 200
    assert prepare(client, preparing_order["id"], merchant_a["token"]).status_code == 200
    assert cancel(
        client,
        preparing_order["id"],
        merchant_a["token"],
        {"confirm": True},
    ).status_code == 200
    assert db_order(preparing_order["id"]).status == OrderStatusEnum.CANCELLED


def test_cannot_cancel_ready_or_completed_order(
    client,
    student,
    merchant_a,
    tenant_a,
    menu_a,
):
    ready_order = make_order(
        client,
        student,
        tenant_a["id"],
        menu_a["id"],
        method="CASH",
    )
    assert confirm_cash(client, ready_order["id"], merchant_a["token"]).status_code == 200
    assert accept(client, ready_order["id"], merchant_a["token"]).status_code == 200
    assert prepare(client, ready_order["id"], merchant_a["token"]).status_code == 200
    assert ready(client, ready_order["id"], merchant_a["token"]).status_code == 200

    response = cancel(client, ready_order["id"], merchant_a["token"])
    assert response.status_code == 400
    assert db_order(ready_order["id"]).status == OrderStatusEnum.READY

    completed_order = make_order(
        client,
        student,
        tenant_a["id"],
        menu_a["id"],
        method="CASH",
    )
    assert confirm_cash(client, completed_order["id"], merchant_a["token"]).status_code == 200
    assert accept(client, completed_order["id"], merchant_a["token"]).status_code == 200
    assert prepare(client, completed_order["id"], merchant_a["token"]).status_code == 200
    assert ready(client, completed_order["id"], merchant_a["token"]).status_code == 200
    assert complete(client, completed_order["id"], merchant_a["token"]).status_code == 200

    response = cancel(client, completed_order["id"], merchant_a["token"])
    assert response.status_code == 400
    assert db_order(completed_order["id"]).status == OrderStatusEnum.COMPLETED


def test_student_cannot_cancel_other_students_order(
    client,
    student,
    other_student,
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

    response = cancel(client, order["id"], other_student["token"])
    assert response.status_code == 403
    assert db_order(order["id"]).status == OrderStatusEnum.PENDING_PAYMENT


def test_accept_nonexistent_order_returns_404(
    client,
    merchant_a,
):
    response = accept(client, 999999, merchant_a["token"])
    assert response.status_code == 404


def test_cancelled_pending_order_cannot_be_accepted(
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
    assert cancel(client, order["id"], student["token"]).status_code == 200

    response = accept(client, order["id"], merchant_a["token"])
    assert response.status_code == 400
    assert db_order(order["id"]).status == OrderStatusEnum.CANCELLED


def test_merchant_cannot_prepare_order_without_successful_payment(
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

    # Simulate legacy/inconsistent data: order moved to ACCEPTED while the
    # payment is still PENDING.
    force_order_status(order["id"], OrderStatusEnum.ACCEPTED)
    force_payment_status(order["id"], PaymentStatusEnum.PENDING)

    response = prepare(client, order["id"], merchant_a["token"])
    assert response.status_code == 400
    assert db_order(order["id"]).status == OrderStatusEnum.ACCEPTED
    assert db_order(order["id"]).payment.status == PaymentStatusEnum.PENDING