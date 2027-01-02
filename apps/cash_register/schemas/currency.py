"""The business's currency, as a count of the drawer reads it: its decimals, its notes and its coins."""

from ninja import Field, Schema

class CurrencyOut(Schema):
    currency: str = Field(description="The business's currency, ISO 4217.", examples=["EUR"])
    decimals: int = Field(description="Its decimals: 2 in EUR, 0 in JPY, 3 in KWD.", examples=[2])
    bills: list[str] = Field(
        description="Its notes, largest first (face value in major units); empty = no table.",
        examples=[["500", "200", "100", "50", "20", "10", "5"]],
    )
    coins: list[str] = Field(
        description="Its coins, largest first (face value in major units); empty = no table.",
        examples=[["2", "1", "0.50", "0.20", "0.10", "0.05", "0.02", "0.01"]],
    )
