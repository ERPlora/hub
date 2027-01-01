"""The job vitest of .github/workflows/test.yml runs the suite on a clock moved to another month and year (TEST_CLOCK,
vitest.clock.ts): a test that writes today's month or year by hand, instead of setting its own clock, fails on the
branch that adds it, not on the first day of the next month for every branch at once.
"""

from datetime import datetime
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[1]
VITEST = yaml.safe_load((ROOT / ".github/workflows/test.yml").read_text())["jobs"]["vitest"]


def test_the_suite_runs_on_the_moved_clock_named_by_an_iso_instant():
    step = next(step for step in VITEST["steps"] if "test-shard.sh vitest" in str(step.get("run", "")))
    moved = datetime.fromisoformat(step["env"]["TEST_CLOCK"])
    assert moved.tzinfo is not None
