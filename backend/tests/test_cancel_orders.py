from app.models.models import OrderStatusEnum, PaymentStatusEnum
from helpers import (
    confirm_cash,
    db_history,
    db_order,
    force_order_status,
    force_payment_status,
    make_order,
    status_value,
)


def cancel(client, order_id: int, token: str, body=None):
    url = f"/api/v1/orders/{order_id}/cancel/"
    if body is None:
        return client.post(url, headers=auth_header(token))
    return client.post(url, json=body, headers=auth_header(token))


def auth_header(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


def accept(client, order_id: int, token: str):
    return client.post(
        f"/api/v1/orders/{order_id}/accept/",
        headers=auth_header(token),
    )


def prepare(client, order_id: int, token: str):
    return client.post(
        f"/api/v1/orders/{order_id}/preparing/",
        headers=auth_header(token),
    )


def ready(client, order_id: int, token: str):
    return client.post(
        f"/api/v1/orders/{order_id}/ready/",
        headers=auth_header(token),
    )


def complete(client, order_id: int, token: str):
    return client.post(
        f"/api/v1/orders/{order_id}/complete/",
        headers=auth_header(token),
    )


def history_statuses(order_id: int) -> list[str]:
    return [status_value(item.status) for item in db_history(order_id)]


def history_notes(order_id: int) -> list[str]:
    return [item.notes or "" for item in db_history(order_id)]


def make_paid(client, student, merchant_a, tenant_a, menu_a):
    order = make_order(
        client,
        student,
        tenant_a["id"],
        menu_a["id"],
        method="CASH",
    )
    response = confirm_cash(client, order["id"], merchant_a["token"])
    assert response.status_code == 200, response.text
    return order


def make_accepted(client, student, merchant_a, tenant_a, menu_a):
    order = make_paid(
        client,
        student,
        merchant_a,
        tenant_a,
        menu_a,
    )
    response = accept(client, order["id"], merchant_a["token"])
    assert response.status_code == 200, response.text
    return order


def make_preparing(client, student, merchant_a, tenant_a, menu_a):
    order = make_accepted(
        client,
        student,
        merchant_a,
        tenant_a,
        menu_a,
    )
    response = prepare(client, order["id"], merchant_a["token"])
    assert response.status_code == 200, response.text
    return order


def test_student_can_cancel_pending_own_order(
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
    assert history_statuses(order["id"]) == [
        "PENDING_PAYMENT",
        "CANCELLED",
    ]


def test_student_cannot_cancel_other_students_pending_order(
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
        method="CASH",
    )

    response = cancel(client, order["id"], other_student["token"])
    assert response.status_code == 403
    assert db_order(order["id"]).status == OrderStatusEnum.PENDING_PAYMENT
    assert db_order(order["id"]).payment.status == PaymentStatusEnum.PENDING


def test_pending_payment_with_success_is_rejected(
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
    force_payment_status(order["id"], PaymentStatusEnum.SUCCESS)

    response = cancel(client, order["id"], student["token"])
    assert response.status_code == 409
    assert "pending" in response.json()["detail"].lower()
    assert db_order(order["id"]).status == OrderStatusEnum.PENDING_PAYMENT
    assert db_order(order["id"]).payment.status == PaymentStatusEnum.SUCCESS


def test_merchant_cannot_cancel_other_tenant_paid_order(
    client,
    student,
    merchant_a,
    merchant_b,
    tenant_a,
    menu_a,
):
    order = make_paid(
        client,
        student,
        merchant_a,
        tenant_a,
        menu_a,
    )

    response = cancel(client, order["id"], merchant_b["token"])
    assert response.status_code == 403
    assert db_order(order["id"]).status == OrderStatusEnum.PAID
    assert db_order(order["id"]).payment.status == PaymentStatusEnum.SUCCESS


def test_admin_can_cancel_cross_tenant_paid_order_with_confirmation(
    client,
    student,
    admin,
    merchant_b,
    tenant_b,
    menu_b,
):
    order = make_paid(
        client,
        student,
        merchant_b,
        tenant_b,
        menu_b,
    )

    response = cancel(
        client,
        order["id"],
        admin["token"],
        {"confirm": True},
    )
    assert response.status_code == 200, response.text
    data = response.json()
    assert data["status"] == "CANCELLED"
    assert data["payment"]["status"] == "SUCCESS"

    note = history_notes(order["id"])[-1].lower()
    assert "refund" in note
    assert "manual" in note


def test_paid_without_confirmation_is_rejected(
    client,
    student,
    merchant_a,
    tenant_a,
    menu_a,
):
    order = make_paid(
        client,
        student,
        merchant_a,
        tenant_a,
        menu_a,
    )
    before_history = len(db_history(order["id"]))

    response = cancel(client, order["id"], merchant_a["token"])
    assert response.status_code == 409
    detail = response.json()["detail"].lower()
    assert "konfirmasi" in detail
    assert "refund" in detail

    assert db_order(order["id"]).status == OrderStatusEnum.PAID
    assert db_order(order["id"]).payment.status == PaymentStatusEnum.SUCCESS
    assert len(db_history(order["id"])) == before_history


def test_accepted_without_confirmation_is_rejected(
    client,
    student,
    merchant_a,
    tenant_a,
    menu_a,
):
    order = make_accepted(
        client,
        student,
        merchant_a,
        tenant_a,
        menu_a,
    )
    before_history = len(db_history(order["id"]))

    response = cancel(client, order["id"], merchant_a["token"])
    assert response.status_code == 409
    assert "konfirmasi" in response.json()["detail"].lower()

    assert db_order(order["id"]).status == OrderStatusEnum.ACCEPTED
    assert db_order(order["id"]).payment.status == PaymentStatusEnum.SUCCESS
    assert len(db_history(order["id"])) == before_history


def test_preparing_without_confirmation_is_rejected(
    client,
    student,
    merchant_a,
    tenant_a,
    menu_a,
):
    order = make_preparing(
        client,
        student,
        merchant_a,
        tenant_a,
        menu_a,
    )
    before_history = len(db_history(order["id"]))

    response = cancel(client, order["id"], merchant_a["token"])
    assert response.status_code == 409
    assert "konfirmasi" in response.json()["detail"].lower()

    assert db_order(order["id"]).status == OrderStatusEnum.PREPARING
    assert db_order(order["id"]).payment.status == PaymentStatusEnum.SUCCESS
    assert len(db_history(order["id"])) == before_history


def test_paid_can_be_cancelled_with_confirmation(
    client,
    student,
    merchant_a,
    tenant_a,
    menu_a,
):
    order = make_paid(
        client,
        student,
        merchant_a,
        tenant_a,
        menu_a,
    )

    response = cancel(
        client,
        order["id"],
        merchant_a["token"],
        {"confirm": True},
    )
    assert response.status_code == 200, response.text
    data = response.json()
    assert data["status"] == "CANCELLED"
    assert data["payment"]["status"] == "SUCCESS"

    note = history_notes(order["id"])[-1].lower()
    assert "refund" in note
    assert "manual" in note


def test_accepted_can_be_cancelled_with_confirmation(
    client,
    student,
    merchant_a,
    tenant_a,
    menu_a,
):
    order = make_accepted(
        client,
        student,
        merchant_a,
        tenant_a,
        menu_a,
    )

    response = cancel(
        client,
        order["id"],
        merchant_a["token"],
        {"confirm": True},
    )
    assert response.status_code == 200, response.text
    assert response.json()["status"] == "CANCELLED"
    assert response.json()["payment"]["status"] == "SUCCESS"


def test_preparing_can_be_cancelled_with_confirmation(
    client,
    student,
    merchant_a,
    tenant_a,
    menu_a,
):
    order = make_preparing(
        client,
        student,
        merchant_a,
        tenant_a,
        menu_a,
    )

    response = cancel(
        client,
        order["id"],
        merchant_a["token"],
        {"confirm": True},
    )
    assert response.status_code == 200, response.text
    assert response.json()["status"] == "CANCELLED"
    assert response.json()["payment"]["status"] == "SUCCESS"


def test_ready_cannot_be_cancelled(
    client,
    student,
    merchant_a,
    tenant_a,
    menu_a,
):
    order = make_preparing(
        client,
        student,
        merchant_a,
        tenant_a,
        menu_a,
    )
    response = ready(client, order["id"], merchant_a["token"])
    assert response.status_code == 200, response.text

    before_history = len(db_history(order["id"]))
    response = cancel(
        client,
        order["id"],
        merchant_a["token"],
        {"confirm": True},
    )
    assert response.status_code == 400
    assert db_order(order["id"]).status == OrderStatusEnum.READY
    assert db_order(order["id"]).payment.status == PaymentStatusEnum.SUCCESS
    assert len(db_history(order["id"])) == before_history


def test_completed_cannot_be_cancelled(
    client,
    student,
    merchant_a,
    tenant_a,
    menu_a,
):
    order = make_preparing(
        client,
        student,
        merchant_a,
        tenant_a,
        menu_a,
    )
    assert ready(client, order["id"], merchant_a["token"]).status_code == 200
    response = complete(client, order["id"], merchant_a["token"])
    assert response.status_code == 200, response.text

    before_history = len(db_history(order["id"]))
    response = cancel(
        client,
        order["id"],
        merchant_a["token"],
        {"confirm": True},
    )
    assert response.status_code == 400
    assert db_order(order["id"]).status == OrderStatusEnum.COMPLETED
    assert db_order(order["id"]).payment.status == PaymentStatusEnum.SUCCESS
    assert len(db_history(order["id"])) == before_history


def test_paid_with_pending_payment_is_rejected(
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
    force_order_status(order["id"], OrderStatusEnum.PAID)

    response = cancel(
        client,
        order["id"],
        merchant_a["token"],
        {"confirm": True},
    )
    assert response.status_code == 409
    assert "pembayaran" in response.json()["detail"].lower()
    assert db_order(order["id"]).status == OrderStatusEnum.PAID
    assert db_order(order["id"]).payment.status == PaymentStatusEnum.PENDING


def test_repeated_cancellation_is_rejected(
    client,
    student,
    merchant_a,
    tenant_a,
    menu_a,
):
    order = make_paid(
        client,
        student,
        merchant_a,
        tenant_a,
        menu_a,
    )

    first = cancel(
        client,
        order["id"],
        merchant_a["token"],
        {"confirm": True},
    )
    assert first.status_code == 200, first.text

    second = cancel(
        client,
        order["id"],
        merchant_a["token"],
        {"confirm": True},
    )
    assert second.status_code == 400
    assert db_order(order["id"]).status == OrderStatusEnum.CANCELLED


def test_failed_cancellation_leaves_no_partial_changes(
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
    force_payment_status(order["id"], PaymentStatusEnum.SUCCESS)

    before_status = db_order(order["id"]).status
    before_payment = db_order(order["id"]).payment.status
    before_history = len(db_history(order["id"]))

    response = cancel(client, order["id"], student["token"])
    assert response.status_code == 409

    after = db_order(order["id"])
    assert after.status == before_status
    assert after.payment.status == before_payment
    assert len(db_history(order["id"])) == before_history


def test_student_cannot_cancel_paid_order_even_with_confirmation(
    client,
    student,
    merchant_a,
    tenant_a,
    menu_a,
):
    order = make_paid(
        client,
        student,
        merchant_a,
        tenant_a,
        menu_a,
    )

    response = cancel(
        client,
        order["id"],
        student["token"],
        {"confirm": True},
    )
    assert response.status_code == 403
    assert db_order(order["id"]).status == OrderStatusEnum.PAID
    assert db_order(order["id"]).payment.status == PaymentStatusEnum.SUCCESS