"""Settings of the test run (``pytest.ini``): ``config.settings`` with Vite's default port and a short wait for a cut.

A second checkout carries ``VITE_DEV_PORT`` in its shell or its ``.env`` (tests/e2e/README.md «Varias
ejecuciones a la vez»), and pytest-django loads the settings before any conftest runs, so the port is
pinned here, in the environment, which wins over ``.env`` in python-decouple: the tests that pin 5173
(the SPA's dev HTML, ``LIVE["vite"]``) hold whatever the developer sets. ``VITE_DEV_PORT`` itself is
tested by importing ``config.settings`` anew (``config/tests/test_settings.py``).

The cache is the process's memory whatever ``VALKEY_URL`` says: ``conftest.py`` empties it around every test (the
attempt counts of ``base.throttle``), which on a real Valkey would wipe whatever it holds. It refuses what the Valkey
cluster of AWS refuses (``base/cache.py``): a call on keys of different hash slots fails the test that makes it.
"""

import os

os.environ["VITE_DEV_PORT"] = "5173"
# A cut of the database (live.database_cut, BASE-F111) is waited for 1 s in the suite, not production's 20: a test that
# makes the database unreachable gets its 503 without a 20 s sleep. The default itself is tested by importing
# config.settings anew (config/tests/test_settings_databases.py), and each test of the cut sets its own limit.
os.environ.setdefault("DB_CUT_WAIT_SECONDS", "1")

from config.settings import *  # noqa: E402, F403

CACHES = {"default": {"BACKEND": "base.cache.ClusterLocMemCache"}}

# No thread of the meter in the tests (base/meter.py), whoever imports config.asgi: they write by calling flush().
METER_ENABLED = False
# Nor one building every operation's schemas (base/schema_warmup.py), which the tests that count them would see.
SCHEMA_WARMUP_ENABLED = False
# Nor one working out the catalogue of operations (base/operations_warmup.py): the tests that read it do, once.
OPERATIONS_WARMUP_ENABLED = False

# The migrator runs only with its own credentials (base.tenancy.migrator.servers.migrator_credentials, never default's in
# production): in the tests, the one user of the tests' Postgres, as the hub-migrate task's DB_MIGRATOR_* are its.
os.environ.setdefault("DB_MIGRATOR_USER", DATABASES["default"]["USER"])  # noqa: F405
os.environ.setdefault("DB_MIGRATOR_PASSWORD", DATABASES["default"]["PASSWORD"])  # noqa: F405
