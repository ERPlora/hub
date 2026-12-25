"""Where a working branch left the branch its pull request goes to, for the checks that compare with that point.

A branch leaves origin/develop, or origin/main before develop holds its work: the nearer of the two points is the one
that leaves out the most of what others merged. The merge queue tests a promotion, which holds all of develop, so
its nearest point would be itself: the CI names the ref with COMPARE_WITH there (.github/workflows/test.yml).
"""

import os
import subprocess
from pathlib import Path

MAIN = "origin/main"
DEVELOP = "origin/develop"
OVERRIDE = "COMPARE_WITH"


def git(repo: Path, *args: str) -> subprocess.CompletedProcess[str]:
    return subprocess.run(["git", *args], cwd=repo, capture_output=True, text=True, check=False)


def merge_base(repo: Path) -> subprocess.CompletedProcess[str]:
    """Git's answer with the point where HEAD left its base; a failed one, about main, when main is not there."""
    if named := os.environ.get(OVERRIDE):
        return git(repo, "merge-base", "HEAD", named)
    main = git(repo, "merge-base", "HEAD", MAIN)
    develop = git(repo, "merge-base", "HEAD", DEVELOP)
    if main.returncode != 0 or develop.returncode != 0:
        return main
    nearer = git(repo, "merge-base", "--is-ancestor", main.stdout.strip(), develop.stdout.strip())
    return develop if nearer.returncode == 0 else main
