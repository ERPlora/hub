"""Redsys's notice of how a payment went: the three fields it posts, by the names it gives them."""

from uuid import UUID

from ninja import Field, Schema

from apps.redsys.schemas.payments import PaymentStatus


class NoticeIn(Schema):
    """Whatever else the form brings is left out: the signed data travel inside ``Ds_MerchantParameters``."""

    Ds_SignatureVersion: str = Field(description="How the notice is signed.")
    Ds_MerchantParameters: str = Field(description="The signed data, encoded.")
    Ds_Signature: str = Field(description="The signature, with the business's key.")


class NoticeOut(Schema):
    id: UUID = Field(description="The payment.")
    status: PaymentStatus = Field(description="How it is now.")
