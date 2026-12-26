"""The tree the tests of ``scripts/checks.sh fast`` run it in (``head_tree`` in test_checks.py) leaves out the tests that
walk every app, and still passes the guardrail that asks a new module for the test named after it: that test may be one
of those that walk every app, as the one of the names of Reports' codes is."""

from pathlib import Path

from test_checks import TREE_GUARDS, commit, head_checked_out, load_helper, without_the_other_guards
from test_guardrails_module_tests import untested

from scripts import affected_tests

MODULE, ITS_TEST = "apps/demo/unseen.py", "apps/demo/tests/test_unseen.py"
WALKER = """from live.operations import registry


def names():
    return sorted(registry)
"""
ITS_TEST_WALKS_TOO = """from apps.demo.unseen import names


def test_names():
    assert names()
"""


def test_a_new_module_whose_own_test_walks_every_app_still_has_it_in_the_tree():
    with head_checked_out() as tree:
        commit(tree, {MODULE: WALKER, ITS_TEST: ITS_TEST_WALKS_TOO})
        walkers = load_helper().every_app_walkers(tree)
        assert ITS_TEST in walkers  # positive control: it is one of the tests the tree leaves out
        commit(tree, without_the_other_guards(tree))
        assert untested(tree) == []
        # None of them runs again inside every test of the command: the tree is read anew, not as it was before.
        affected_tests.python_files.cache_clear()
        assert {Path(path).name for path in load_helper().every_app_walkers(tree)} <= set(TREE_GUARDS)
