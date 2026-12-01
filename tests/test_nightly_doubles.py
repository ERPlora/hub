"""Tests of tests/nightly_doubles.py: the throwaway repositories the nightly tests run on."""

import os
import subprocess

from nightly_doubles import World


def started(*arguments: str) -> str:
    """The commands git starts while it runs the given one, as GIT_TRACE writes them."""
    done = subprocess.run(["git", "-c", "user.name=nightly", "-c", "user.email=nightly@example.com", *arguments],
                          env={**os.environ, "GIT_TRACE": "1"}, check=True, capture_output=True, text=True)
    return done.stderr


def test_no_repository_of_the_world_starts_gits_automatic_maintenance(tmp_path):
    world = World(tmp_path)
    for repo in ("hub", "saas"):
        remote, clone = world.root / "remote" / repo, world.erplora / repo
        assert "maintenance run" not in started("-C", str(remote), "commit", "-q", "--allow-empty", "-m", "later")
        assert "maintenance run" not in started("-C", str(clone), "fetch", "-q", "origin")
