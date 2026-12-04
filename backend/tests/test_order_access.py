from types import SimpleNamespace

import pytest
from fastapi import HTTPException

from app.api.v1.endpoints.order import check_order_access
from app.models.models import RoleEnum


class FakeQuery:
    def __init__(self, tenant):
        self.tenant = tenant

    def filter(self, *args, **kwargs):
        return self

    def first(self):
        return self.tenant


class FakeDb:
    def __init__(self, tenant):
        self.tenant = tenant

    def query(self, model):
        return FakeQuery(self.tenant)


def test_admin_can_access_any_order():
    check_order_access(
        FakeDb(None),
        SimpleNamespace(tenant_id=1, user_id=2),
        SimpleNamespace(id=99, role=RoleEnum.ADMIN),
    )


def test_merchant_owner_can_access_tenant_order():
    check_order_access(
        FakeDb(SimpleNamespace(id=1, owner_id=7)),
        SimpleNamespace(tenant_id=1, user_id=2),
        SimpleNamespace(id=7, role=RoleEnum.MERCHANT),
    )


def test_merchant_other_tenant_is_forbidden():
    with pytest.raises(HTTPException) as exc:
        check_order_access(
            FakeDb(SimpleNamespace(id=2, owner_id=8)),
            SimpleNamespace(tenant_id=1, user_id=2),
            SimpleNamespace(id=7, role=RoleEnum.MERCHANT),
        )
    assert exc.value.status_code == 403


def test_student_owner_can_access_own_order():
    check_order_access(
        FakeDb(None),
        SimpleNamespace(tenant_id=1, user_id=5),
        SimpleNamespace(id=5, role=RoleEnum.STUDENT),
    )


def test_student_other_order_is_forbidden():
    with pytest.raises(HTTPException) as exc:
        check_order_access(
            FakeDb(None),
            SimpleNamespace(tenant_id=1, user_id=6),
            SimpleNamespace(id=5, role=RoleEnum.STUDENT),
        )
    assert exc.value.status_code == 403


def test_unknown_role_is_forbidden():
    with pytest.raises(HTTPException) as exc:
        check_order_access(
            FakeDb(None),
            SimpleNamespace(tenant_id=1, user_id=5),
            SimpleNamespace(id=5, role="GUEST"),
        )
    assert exc.value.status_code == 403