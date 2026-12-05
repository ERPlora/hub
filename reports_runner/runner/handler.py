"""The Lambda function's entry point (``runner.handler.handle``): runs the block of the event and answers its
outcome in the same call, with what it printed and how long it took."""

import json
import time

from runner import sandbox
from runner.protocol import failure
from runner.request import BadRequest, Block, parse

MEGABYTE = 1024 * 1024
#: Lambda answers at most 6 MB; what is left is room for the answer's own envelope.
MAX_RESPONSE_BYTES = int(5.5 * MEGABYTE)


def handle(event, context) -> dict:
    started = time.monotonic()
    try:
        block = parse(event)
    except BadRequest as error:
        return respond(failure("bad_request", str(error)), "", started)
    finished = sandbox.run(block, MAX_RESPONSE_BYTES)
    return respond(outcome_of(finished, block), finished.stdout, started)


def outcome_of(finished: sandbox.Finished, block: Block) -> dict:
    if finished.timed_out:
        return failure("timeout", f"The block ran for more than {block.timeout_seconds:g} s and was stopped.")
    if finished.result_size > MAX_RESPONSE_BYTES:
        return too_large(finished.result_size)
    if finished.result is None:
        return failure("code_error", f"The block's process ended without a result (exit code {finished.exit_code}).")
    return finished.result


def too_large(size: int) -> dict:
    return failure(
        "output_too_large",
        f"The block's outputs take {size / MEGABYTE:.1f} MB, over the {MAX_RESPONSE_BYTES / MEGABYTE:.1f} MB an answer "
        "can carry: show fewer rows or smaller images.",
    )


def respond(outcome: dict, stdout: str, started: float) -> dict:
    response = {**outcome, "stdout": stdout, "duration_ms": elapsed_ms(started)}
    # Measured as Lambda sends it: JSON with every character outside ASCII escaped.
    size = len(json.dumps(response))
    if size > MAX_RESPONSE_BYTES:
        return {**too_large(size), "stdout": stdout, "duration_ms": elapsed_ms(started)}
    return response


def elapsed_ms(started: float) -> int:
    return round((time.monotonic() - started) * 1000)
