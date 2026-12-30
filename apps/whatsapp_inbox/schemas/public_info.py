"""What the business shows its customers, as the automatic answers read it (WHATSAPP_INBOX-F43)."""

from ninja import Field, Schema


class PublicInfoIn(Schema):
    """No input: this business."""


class PublicInfoOut(Schema):
    about: str = Field(description="Who it is, where it is, how to reach it and when it opens the next days, as text.")
    catalog: str = Field(description="Its menu, or its services, by category with their prices, as text; empty: none.")
