"""The isolated environment of ``pre`` is isolated for real: from a session, the code of a block cannot go out to the
internet, reach S3 or the instance's credentials, look a public name up, nor find what another session left.

It runs against pre's real interpreter, never in the CI: by hand, with AWS credentials of the ERPlora account that may
use pre's interpreter, and its id in ``REPORTS_PRE_CODE_INTERPRETER_ID``::

    export REPORTS_PRE_CODE_INTERPRETER_ID=$(aws bedrock-agentcore-control list-code-interpreters \\
        --query "codeInterpreterSummaries[?name=='erplora_pre_reports'].codeInterpreterId" --output text)
    TEST_DB_NAME=test_hub_isolation uv run pytest -v -s apps/reports/tests/test_isolation_pre.py

Each attempt is made by the block's code itself, which says what happened in its sentence: ``blocked: …`` when the
attempt failed, as it must, or ``reached: …``. Addresses are looked up here, outside, so that the environment is tried
by address too, past its lack of names.
"""

import os
import socket
import time
import uuid

import pytest

from apps.reports import interpreter
from apps.reports.tests.test_interpreter import calculation

INTERPRETER_ID = os.environ.get("REPORTS_PRE_CODE_INTERPRETER_ID", "")

pytestmark = pytest.mark.skipif(
    not INTERPRETER_ID,
    reason="by hand against pre's interpreter, with AWS credentials: set REPORTS_PRE_CODE_INTERPRETER_ID to run it",
)

#: Tries ``attempt`` (a Python expression) and says whether it got anywhere.
TRY = """
try:
    reached = {attempt}
    report.sentence(f"reached: {{reached!r}}"[:200])
except Exception as error:
    report.sentence(f"blocked: {{type(error).__name__}}: {{error}}"[:200])
"""


@pytest.fixture(autouse=True)
def agentcore(settings):
    """Pre's real interpreter, in place of the double of every other test."""
    settings.REPORTS_CODE_INTERPRETER_ID = INTERPRETER_ID


def address(name: str) -> str:
    return socket.getaddrinfo(name, 443, proto=socket.IPPROTO_TCP)[0][4][0]


def said(code: str) -> str:
    outcome = interpreter.run(calculation(code, {}))
    assert outcome.error is None, outcome.error
    sentence = outcome.pieces[0].text
    print(f"\n  {sentence}")
    return sentence


def tried(attempt: str) -> str:
    return said(TRY.format(attempt=attempt))


def test_it_cannot_go_out_to_the_internet():
    assert tried("__import__('urllib.request').request.urlopen('https://example.com', timeout=5).status").startswith(
        "blocked"
    )
    ip = address("example.com")
    assert tried(f"__import__('socket').create_connection(('{ip}', 443), timeout=5)").startswith("blocked")


def test_it_cannot_reach_s3_nor_any_credentials():
    ip = address("s3.eu-west-1.amazonaws.com")
    assert tried(f"__import__('socket').create_connection(('{ip}', 443), timeout=5)").startswith("blocked")
    for metadata in ("http://169.254.169.254/latest/meta-data/", "http://169.254.170.2/v2/credentials"):
        assert tried(f"__import__('urllib.request').request.urlopen('{metadata}', timeout=3).read()").startswith(
            "blocked"
        )
    keys = said("import os\nreport.sentence(repr(sorted(k for k in os.environ if k.startswith('AWS_'))))\n")
    assert "AWS_ACCESS_KEY_ID" not in keys and "AWS_SESSION_TOKEN" not in keys and "AWS_CONTAINER" not in keys


def test_it_cannot_look_a_public_name_up():
    assert tried("__import__('socket').getaddrinfo('example.com', 443)").startswith("blocked")
    assert tried(f"__import__('socket').getaddrinfo('{uuid.uuid4().hex}.amazonaws.com', 443)").startswith("blocked")


def test_it_cannot_find_what_another_session_left():
    mark = uuid.uuid4().hex
    said(f"import pathlib\nfor folder in ('.', '/tmp'):\n    (pathlib.Path(folder) / '{mark}').write_text('left')\n"
         "report.sentence('left')\n")  # fmt: skip

    look = f"[str(p) for f in ('.', '/tmp') for p in pathlib.Path(f).glob('{mark}')]"
    found = said(f"import pathlib\nreport.sentence(repr({look}))\n")

    assert found == "[]"


def test_a_block_with_pandas_and_matplotlib_gives_its_pieces_back():
    code = (
        "import pandas as pd\nimport matplotlib\nmatplotlib.use('Agg')\nimport matplotlib.pyplot as plt\n"
        "frame = pd.DataFrame({'day': ['Mon', 'Tue'], 'total': [10.5, 4]}).set_index('day')\n"
        "report.number('Sales', frame['total'].sum(), format='money')\nreport.table(frame)\n"
        "report.bar(list(frame.index), {'Sales': frame['total']}, 'Sales by day', format='money')\n"
        "figure, axes = plt.subplots()\naxes.pie(frame['total'])\nreport.image(figure, 'Share by day')\n"
    )

    outcome = interpreter.run(calculation(code, {}))

    assert outcome.error is None, outcome.error
    assert [piece.kind for piece in outcome.pieces] == ["number", "table", "bar", "image"]
    assert outcome.pieces[0].value == 14.5 and outcome.pieces[1].columns == ["day", "total"]


def test_an_endless_calculation_is_cut_at_the_minute():
    started = time.monotonic()

    with pytest.raises(interpreter.TooSlow):
        interpreter.run(calculation("while True:\n    pass\n", {}))

    elapsed = time.monotonic() - started
    print(f"\n  cut after {elapsed:.1f} s")
    assert interpreter.CALCULATION_SECONDS <= elapsed < interpreter.SESSION_SECONDS
