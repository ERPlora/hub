"""Tests of the built reports runner image, invoked through the runtime interface emulator of the Lambda base image as
Lambda runs it: read-only root filesystem, writable /tmp only, a user that is not root, and the role's credentials in
the function's environment. Only the standard library: it runs wherever Docker and Python are.

    docker buildx build --platform linux/arm64 --provenance=false -t erplora/reports-runner:test --load reports_runner
    python3 reports_runner/image.test.py erplora/reports-runner:test
"""

import base64
import json
import subprocess
import sys
import time
import urllib.error
import urllib.request

SALES = (
    "date,total,staff\n2026-11-01T10:15:00,10.5,Ana\n2026-11-01T13:40:00,4.5,Luis\n"
    "2026-11-02T11:05:00,5,Ana\n2026-11-02T21:30:00,12,Luis\n"
)
DRAW = """
import matplotlib.pyplot as plt
sales = data["sales"]
print("rows:", len(sales))
by_day = sales.groupby(sales["date"].dt.day)["total"].sum()
show.figure("Sales", sales["total"].sum(), format="currency")
show.chart(by_day, kind="line", title="Sales by day")
fig, ax = plt.subplots()
ax.bar(by_day.index, by_day.values)
show.image(fig)
"""
LIBRARIES = """
import io
import openpyxl
import scipy.stats
show.figure("Mean", scipy.stats.tmean(data["sales"]["total"]))
book = io.BytesIO()
data["sales"].to_excel(book, index=False, engine="xlsxwriter")
show.file("sales.xlsx", book.getvalue())
show.text(openpyxl.load_workbook(io.BytesIO(book.getvalue())).active["C2"].value)
"""
TEXT = """
first = data["sales"].iloc[0]
show.text(f"El {fmt.date(first['date'])} vendiste {fmt.amount(first['total'])}, el {fmt.percent(50)}")
"""
ENVIRONMENT = "import json, os\nshow.text(json.dumps(sorted(k for k in os.environ if k.startswith('AWS_'))))"
LEAVE = "open('/tmp/left.txt', 'w').write('first')\nopen('left.txt', 'w').write('first')"
LOOK = "import glob, json\nshow.text(json.dumps(glob.glob('/tmp/**/left.txt', recursive=True)))"


def event(code: str, timeout_seconds: float = 30) -> dict:
    return {"code": code, "sources": {"sales": {"format": "csv", "content": SALES}}, "params": {},
            "timeout_seconds": timeout_seconds}


def kinds(answer: dict) -> list[str]:
    return [output["type"] for output in answer.get("outputs", [])]


def error_kind(answer: dict) -> str | None:
    return answer.get("error", {}).get("kind")


#: Each check: what it says, the event it sends, and what the answer must hold.
CHECKS = (
    ("a block with pandas and a matplotlib image answers its outputs", event(DRAW),
     lambda a: kinds(a) == ["figure", "chart", "image"]),
    ("the image is a PNG", event(DRAW),
     lambda a: base64.b64decode(a["outputs"][2]["data"]).startswith(b"\x89PNG")),
    ("what the block printed comes back, without matplotlib building its font list", event(DRAW),
     lambda a: a["stdout"] == "rows: 4\n"),
    ("scipy, XlsxWriter and openpyxl are there", event(LIBRARIES),
     lambda a: kinds(a) == ["figure", "file", "text"] and a["outputs"][2]["text"] == "Ana"),
    ("the dates and the amounts of a text are written in the business's language and currency",
     {**event(TEXT), "params": {"language": "es", "currency": "EUR"}},
     lambda a: a["outputs"] == [{"type": "text", "text": "El 1 de noviembre de 2026 vendiste 10,50\xa0€, el 50\xa0%"}]),
    ("the block sees none of the function's environment", event(ENVIRONMENT),
     lambda a: a["outputs"][0]["text"] == "[]"),
    ("a block that leaves files in /tmp answers", event(LEAVE), lambda a: a["ok"] is True),
    ("the next block sees nothing the previous one left in /tmp", event(LOOK),
     lambda a: a["outputs"][0]["text"] == "[]"),
    ("a block past its time answers a timeout", event("import time\ntime.sleep(60)", timeout_seconds=2),
     lambda a: error_kind(a) == "timeout"),
    ("an error of the code answers code_error", event("data['sales']['amount']"),
     lambda a: error_kind(a) == "code_error" and "KeyError" in a["error"]["message"]),
    ("a malformed event answers bad_request", {"sources": {}}, lambda a: error_kind(a) == "bad_request"),
)


def start(image: str) -> tuple[str, str]:
    """The container's id and the URL its function is invoked at."""
    container = subprocess.run(
        ["docker", "run", "-d", "--read-only", "--tmpfs", "/tmp", "--user", "1000:1000", "-p", "127.0.0.1::8080",
         "-e", "AWS_ACCESS_KEY_ID=AKIAEXAMPLE", "-e", "AWS_SECRET_ACCESS_KEY=example-secret",
         "-e", "AWS_SESSION_TOKEN=example-token", image],
        capture_output=True, text=True, check=True,
    ).stdout.strip()
    address = subprocess.run(["docker", "port", container, "8080/tcp"], capture_output=True, text=True,
                             check=True).stdout.split()[0]
    return container, f"http://{address}/2015-03-31/functions/function/invocations"


def invoke(url: str, body: dict) -> dict:
    """The function's answer; the emulator takes a moment to listen after the container starts."""
    request = urllib.request.Request(url, data=json.dumps(body).encode(), method="POST")
    deadline = time.monotonic() + 30
    while True:
        try:
            with urllib.request.urlopen(request, timeout=90) as response:
                return json.load(response)
        except (urllib.error.URLError, ConnectionError):
            if time.monotonic() > deadline:
                raise
            time.sleep(0.5)


def passed(name: str, answer: dict, holds) -> bool:
    try:
        ok = bool(holds(answer))
    except (KeyError, IndexError, TypeError, ValueError):
        ok = False
    print(f"{'ok  ' if ok else 'FAIL'} - {name}")
    if not ok:
        print(f"       answer: {json.dumps(answer)[:2000]}")
    return ok


def main(image: str) -> int:
    architecture = subprocess.run(["docker", "image", "inspect", "-f", "{{.Os}}/{{.Architecture}}", image],
                                  capture_output=True, text=True, check=True).stdout.strip()
    failures = [] if passed("built for linux/arm64", {"platform": architecture},
                            lambda a: a["platform"] == "linux/arm64") else ["platform"]
    started = time.monotonic()
    container, url = start(image)
    try:
        for number, (name, body, holds) in enumerate(CHECKS):
            answer = invoke(url, body)
            if number == 0:
                print(f"info - first answer {time.monotonic() - started:.1f} s after the container started, "
                      f"{answer.get('duration_ms')} ms of them in the function")
            if not passed(name, answer, holds):
                failures.append(name)
    finally:
        if failures:
            logs = subprocess.run(["docker", "logs", container], capture_output=True, text=True, check=False)
            print((logs.stdout + logs.stderr)[-4000:])
        subprocess.run(["docker", "rm", "-f", container], capture_output=True, check=False)
    print(f"{len(failures)} check(s) failed" if failures else "every check passed")
    return 1 if failures else 0


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("usage: image.test.py <image>")
    sys.exit(main(sys.argv[1]))
