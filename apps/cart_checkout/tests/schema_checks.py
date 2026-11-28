"""What a caller (screen, assistant, API key) may send to the cart_checkout app: the message of each refused field."""

from pydantic import ValidationError


def messages(error: ValidationError) -> dict[str, str]:
    return {
        ".".join(str(part) for part in item["loc"]): str(
            (item.get("ctx") or {}).get("error") or item["msg"]
        )
        for item in error.errors()
    }
