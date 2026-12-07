"""The process that runs one block: ``python -m runner.block`` in the block's folder, which holds request.json.

It loads the data, runs the code with ``data``, ``params``, ``show`` and ``fmt`` (the business's language and currency,
for its texts), and writes result.json: the outputs, or the error with a traceback that starts at the block's own code.
What the code prints goes to this process's stdout.
"""

import json
import linecache
import traceback
from pathlib import Path

from runner import sources
from runner.protocol import REQUEST, RESULT, failure, success
from runner.show import Show
from runner.text import Text

#: The file name the block's code runs under, in its tracebacks.
BLOCK = "<block>"


def execute(request: dict) -> dict:
    try:
        data = sources.load(request["sources"])
    except ValueError as error:
        return failure("bad_request", str(error))
    show = Show()
    params = request["params"]
    namespace = {"__name__": "__main__", "data": data, "params": params, "show": show,
                 "fmt": Text(params.get("language"), params.get("currency"))}
    return run(request["code"], namespace) or success(show.outputs)


def run(code: str, namespace: dict) -> dict | None:
    """The error of the code, or None when it ran to its end."""
    # The block's lines in its traceback, as for a module read from a file.
    linecache.cache[BLOCK] = (len(code), None, code.splitlines(keepends=True), BLOCK)
    try:
        exec(compile(code, BLOCK, "exec"), namespace)
    except (Exception, SystemExit) as error:
        return failure("code_error", traceback.format_exception_only(error)[-1].strip(), trace_of(error))
    return None


def trace_of(error: BaseException) -> str:
    """The traceback from the block's first frame on: this module's frames say nothing about the code."""
    frame = error.__traceback__
    while frame is not None and frame.tb_frame.f_code.co_filename != BLOCK:
        frame = frame.tb_next
    return "".join(traceback.format_exception(type(error), error, frame))


def main() -> None:
    request = json.loads(Path(REQUEST).read_text(encoding="utf-8"))
    result = execute(request)
    Path(RESULT).write_text(json.dumps(result, ensure_ascii=False, allow_nan=False), encoding="utf-8")


if __name__ == "__main__":
    main()
