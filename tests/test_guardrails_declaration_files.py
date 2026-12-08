"""Hand-written type files are written as ``.ts``, for ``pnpm typecheck`` to read their inside.

``skipLibCheck`` skips the inside of every ``.d.ts``: a broken import or a type its module does not export passes
unseen, and the imported name silently becomes ``any``. A ``.ts`` module is checked like any other code. The ``.d.ts``
that remain are converted app by app; compared with where the branch left origin/main, no hand-written ``.d.ts`` path
is added, so the pile only shrinks. ``env.d.ts`` is Vite's standard declaration of the client environment, not
hand-written type code, and stays. The submodules (``packages/``) are their own repos and are not measured here.
"""

from pathlib import Path, PurePosixPath

from allow_list_base import REPO, comparison_point, git

GENERATED_DIRS = frozenset({"node_modules", "dist", "generated"})
SPA_ROOTS = ("frontend/", "base/frontend/")
DECLARATION_GLOBS = ("frontend/**/*.d.ts", "base/frontend/**/*.d.ts", "apps/*/frontend/**/*.d.ts")


def is_hand_written_declaration(path: str) -> bool:
    """A ``.d.ts`` of the SPA's own code: not Vite's ``env.d.ts``, not generated, not a submodule's."""
    parts = PurePosixPath(path).parts
    if not path.endswith(".d.ts") or parts[-1] == "env.d.ts" or GENERATED_DIRS.intersection(parts):
        return False
    if path.startswith(SPA_ROOTS):
        return True
    return len(parts) >= 4 and parts[0] == "apps" and parts[2] == "frontend"


def declaration_files(repo: Path) -> set[str]:
    """Each hand-written ``.d.ts`` of the working tree, as a repo path."""
    found: set[str] = set()
    for pattern in DECLARATION_GLOBS:
        for file in repo.glob(pattern):
            path = file.relative_to(repo).as_posix()
            if is_hand_written_declaration(path):
                found.add(path)
    return found


def declaration_files_at_base(repo: Path) -> set[str]:
    """The same, where the branch left origin/main (the comparison the size allow list uses)."""
    listed = git(repo, "ls-tree", "-r", "--name-only", comparison_point(repo))
    assert listed.returncode == 0, listed.stderr
    return {path for path in listed.stdout.splitlines() if is_hand_written_declaration(path)}


def test_no_new_hand_written_declaration_files() -> None:
    added = declaration_files(REPO) - declaration_files_at_base(REPO)
    assert not added, (
        "new hand-written .d.ts: pnpm typecheck does not read its inside (skipLibCheck), so a broken import or an "
        f"unexported type passes unseen. Write the module as .ts instead: {sorted(added)}"
    )
