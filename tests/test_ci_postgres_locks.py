"""The Postgres of the Python tests has room for the locks of every pytest worker at once.

Its lock table is one for the whole server: ``max_locks_per_transaction`` × ``max_connections`` entries. Emptying a
hub's database locks every table, index and constraint in one transaction, so with the default of 64 one worker fills
it and whichever test comes next fails with «out of shared memory»."""

import re
from pathlib import Path

import yaml

WORKFLOW = Path(__file__).resolve().parents[1] / ".github/workflows/test.yml"
#: Counted in pg_locks while a hub's 219 tables were dropped in one transaction, as a move does.
LOCKS_OF_EMPTYING_A_HUB = 6727
DEFAULT_MAX_LOCKS = 64
DEFAULT_MAX_CONNECTIONS = 100


def test_every_pytest_worker_can_empty_a_hub_at_the_same_time():
    job = yaml.safe_load(WORKFLOW.read_text())["jobs"]["python"]
    initdb = job["services"]["postgres"]["env"].get("POSTGRES_INITDB_ARGS", "")
    setting = re.search(r"-c max_locks_per_transaction=(\d+)", initdb)
    lock_table = int(setting[1] if setting else DEFAULT_MAX_LOCKS) * DEFAULT_MAX_CONNECTIONS
    workers = max(int(count) for count in re.findall(r"'(\d+)'", job["env"]["PYTEST_WORKERS"]))

    assert lock_table >= workers * LOCKS_OF_EMPTYING_A_HUB
