"""How the function and a block's process talk: the files in the block's folder and the shape of an outcome.

Kept apart from the modules that load pandas, so that the function itself never does.
"""

#: What the function writes for the block's process: its code, its data's file names and its params.
REQUEST = "request.json"
#: What the block's process writes back: its outcome.
RESULT = "result.json"


def success(outputs: list[dict]) -> dict:
    return {"ok": True, "outputs": outputs}


def failure(kind: str, message: str, trace: str = "") -> dict:
    """``kind`` is one of code_error, timeout, output_too_large and bad_request."""
    return {"ok": False, "error": {"kind": kind, "message": message, "traceback": trace}}
