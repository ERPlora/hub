"""The kitchen's settings: the card's clock and colours, the sound, the paper, whether the kitchen works
from the screen, and the type a ticket made by hand starts with."""

from ninja import Field, Schema

from apps.kitchen.schemas.fields import In, Minutes, OrderType, SoundTone, Volume


class SettingsOut(Schema):
    show_timer: bool = Field(description="The card shows its clock.", examples=[True])
    warning_minutes: int = Field(
        description="The card turns amber after these minutes.", examples=[10]
    )
    critical_minutes: int = Field(description="The card turns red after these minutes.", examples=[20])
    color_coding: bool = Field(
        description="The card's border follows the clock (green, amber, red).", examples=[True]
    )
    sound_enabled: bool = Field(
        description="The display rings when a ticket arrives or is rushed.", examples=[True]
    )
    sound_volume: int = Field(description="Volume, 0 to 100.", examples=[80])
    sound_tone: SoundTone = Field(description="The tone it rings with: chime, bell or buzzer.", examples=["chime"])
    print_pass: bool = Field(description="Prints the pass when a ticket is ready.", examples=[False])
    works_from_screen: bool = Field(
        description="False: the kitchen cooks from paper and charging serves the rounds.", examples=[True]
    )
    default_order_type: OrderType = Field(
        description="The type a ticket made by hand starts with: dine_in, takeaway or delivery.", examples=["dine_in"]
    )
    timezone: str = Field(
        description="The business's time zone, an IANA name (dates of the History, the ticket's day).",
        examples=["Europe/Madrid"],
    )


class SettingsPatchIn(In):
    show_timer: bool | None = Field(None, description="The card shows its clock.", examples=[True])
    warning_minutes: Minutes | None = Field(
        None, description="Amber after these minutes (1 to 120).", examples=[12]
    )
    critical_minutes: Minutes | None = Field(
        None, description="Red after these minutes (1 to 120), after the amber.", examples=[25]
    )
    color_coding: bool | None = Field(
        None, description="The card's border follows the clock.", examples=[True]
    )
    sound_enabled: bool | None = Field(
        None, description="Ring when a ticket arrives or is rushed.", examples=[True]
    )
    sound_volume: Volume | None = Field(None, description="Volume, 0 to 100.", examples=[60])
    sound_tone: SoundTone | None = Field(
        None, description="The tone it rings with: chime, bell or buzzer.", examples=["bell"]
    )
    print_pass: bool | None = Field(
        None, description="Print the pass when a ticket is ready.", examples=[True]
    )
    works_from_screen: bool | None = Field(
        None, description="False if nobody marks anything on the screen.", examples=[False]
    )
    default_order_type: OrderType | None = Field(
        None,
        description="The type a ticket made by hand starts with: dine_in, takeaway or delivery.",
        examples=["takeaway"],
    )
