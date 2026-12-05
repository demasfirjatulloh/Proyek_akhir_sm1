from datetime import datetime
from decimal import Decimal
from typing import List, Optional

from pydantic import BaseModel, ConfigDict, Field

from app.models.models import (
    OrderTypeEnum,
    OrderStatusEnum,
    PaymentMethodEnum,
    PaymentStatusEnum,
)


class CheckoutItem(BaseModel):
    menu_item_id: int = Field(gt=0)
    quantity: int = Field(gt=0)
    notes: Optional[str] = Field(default=None, max_length=500)


class CheckoutRequest(BaseModel):
    tenant_id: int = Field(gt=0)
    order_type: OrderTypeEnum = OrderTypeEnum.INSTANT
    payment_method: PaymentMethodEnum = PaymentMethodEnum.CASH
    scheduled_pickup_at: Optional[datetime] = None
    cart_items: List[CheckoutItem] = Field(
        default_factory=list,
        min_length=1,
    )


class OrderCancelRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    confirm: bool = Field(
        default=False,
        description=(
            "Set true to confirm cancellation of a paid order. "
            "Refund is not implemented; the payment remains SUCCESS."
        ),
    )


class OrderItemResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    menu_item_id: int
    menu_item_name: str
    quantity: int
    price: Decimal
    notes: Optional[str] = None


class PaymentResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    method: PaymentMethodEnum
    status: PaymentStatusEnum
    qr_string: Optional[str] = None
    created_at: datetime


class OrderResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    order_number: str
    user_id: int
    tenant_id: int
    tenant_name: str
    order_type: OrderTypeEnum
    status: OrderStatusEnum
    scheduled_pickup_at: Optional[datetime] = None
    total_amount: Decimal
    created_at: datetime
    items: List[OrderItemResponse] = Field(default_factory=list)
    payment: PaymentResponse
