"""What the Hub runs in a session of the isolated environment, in the folder where it wrote the block's files: the
block's code, beside the ``report`` helper, and then ``result.json`` with the pieces it gave, or with what stopped it
and the traceback of the block's own lines. Whatever stops the code (an exit too) is its error: the result is always
left."""

import json
import sys
import traceback
from pathlib import Path


def main() -> None:
    sys.path.insert(0, str(Path.cwd()))
    import report

    error = None
    try:
        code = compile(Path("block.py").read_text(encoding="utf-8"), "block.py", "exec")
        exec(code, {"__name__": "__main__", "report": report})
    except BaseException as stopped:  # the code's own failure, whatever it is, goes back as its error
        error = "".join(traceback.format_exception(type(stopped), stopped, stopped.__traceback__.tb_next))
    try:
        result = json.dumps({"pieces": report.pieces, "error": error}, allow_nan=False)
    except (TypeError, ValueError) as unwritable:
        result = json.dumps({"pieces": [], "error": f"The pieces are not JSON: {unwritable}"})
    Path("result.json").write_text(result, encoding="utf-8")


main()
