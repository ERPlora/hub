"""Input and output schemas of the cart_checkout app's operations (OpenAPI, live params, 422 per field).

They are also the JSON Schema of the assistant's tools, so every field says what it is. Money travels in
whole minor units of the cart's currency (as many decimals as it has: 1250 is 12.50 zł, ¥1,250) and quantities as decimals with up to three
places. A cart is named by its id or, as a person says it (assistant, voice), by its session code or its
customer's email or name; an order by its id or its number (``OS-20261014-0003``); a line by its id.
Every input refuses a field it does not declare.
"""

from . import (
    carts as carts,
    fields as fields,
    items as items,
    orders as orders,
    personal_data as personal_data,
    said as said,
)
