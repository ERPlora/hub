"""Hand-written type files are written as ``.ts``, for ``pnpm typecheck`` to read their inside.

``skipLibCheck`` skips the inside of every ``.d.ts``: a broken import or a type its module does not export passes
unseen, and the imported name silently becomes ``any``. A ``.ts`` module is checked like any other code, so none of
the SPA's own type files is a ``.d.ts``. ``env.d.ts`` is Vite's standard declaration of the client environment, not
hand-written type code, and stays. The submodules (``packages/``) are their own repos and are not measured here.
"""

from pathlib import Path, PurePosixPath

from allow_list_base import REPO

GENERATED_DIRS = frozenset({"node_modules", "dist", "generated"})
# What `pnpm build:definitions` writes, outside git.
BUILT_DEFINITIONS = "frontend/definitions/"
SPA_ROOTS = ("frontend/", "base/frontend/")
DECLARATION_GLOBS = ("frontend/**/*.d.ts", "base/frontend/**/*.d.ts", "apps/*/frontend/**/*.d.ts")


def is_hand_written_declaration(path: str) -> bool:
    """A ``.d.ts`` of the SPA's own code: not Vite's ``env.d.ts``, not generated, not a submodule's."""
    parts = PurePosixPath(path).parts
    if not path.endswith(".d.ts") or parts[-1] == "env.d.ts" or GENERATED_DIRS.intersection(parts):
        return False
    if path.startswith(BUILT_DEFINITIONS):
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


def test_finds_a_hand_written_declaration_and_leaves_vite_and_dependencies_alone(tmp_path: Path) -> None:
    planted = {
        "apps/demo/frontend/operations/items.d.ts": True,
        "apps/demo/frontend/operations.d.ts": True,
        "base/frontend/lib/home.d.ts": True,
        "frontend/env.d.ts": False,
        "apps/demo/frontend/env.d.ts": False,
        "apps/demo/frontend/node_modules/pkg/index.d.ts": False,
        "frontend/generated/operations.d.ts": False,
        "frontend/definitions/demo.d.ts": False,
        "apps/demo/frontend/definitions/items.d.ts": True,
        "apps/demo/frontend/operations/items.ts": False,
    }
    for path in planted:
        file = tmp_path / path
        file.parent.mkdir(parents=True, exist_ok=True)
        file.write_text("export {};\n")

    assert declaration_files(tmp_path) == {path for path, counts in planted.items() if counts}


def test_no_hand_written_declaration_files() -> None:
    found = declaration_files(REPO)
    assert not found, (
        "hand-written .d.ts: pnpm typecheck does not read its inside (skipLibCheck), so a broken import or an "
        f"unexported type passes unseen. Write the module as .ts instead: {sorted(found)}"
    )
