"""The image installs the project's dependencies and not the dev group (``uv sync --no-dev`` in the Dockerfile): a
library that only the dev group lists is missing in production, and the build stops when ``register_apps`` imports the
app. An app's own code imports no such library; its tests may."""

import ast
import re
import tomllib
from importlib.metadata import packages_distributions
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def _name(requirement: str) -> str:
    return re.sub(r"[-_.]+", "-", re.split(r"[<>=!~;\[ ]", requirement, maxsplit=1)[0]).lower()


def dev_only_distributions(pyproject: dict) -> set[str]:
    runtime = {_name(r) for r in pyproject["project"]["dependencies"]}
    dev = {_name(r) for r in pyproject["dependency-groups"]["dev"] if isinstance(r, str)}
    return dev - runtime


def is_production(path: Path) -> bool:
    return "tests" not in path.parts and not path.name.startswith("test_") and path.name != "conftest.py"


def imported_modules(source: str) -> set[str]:
    found = set()
    for node in ast.walk(ast.parse(source)):
        if isinstance(node, ast.Import):
            found |= {alias.name.split(".")[0] for alias in node.names}
        elif isinstance(node, ast.ImportFrom) and node.level == 0 and node.module:
            found.add(node.module.split(".")[0])
    return found


def dev_only_imports(apps: Path, dev_only: set[str]) -> list[tuple[str, str]]:
    distributions = {module: {_name(d) for d in names} for module, names in packages_distributions().items()}
    return sorted(
        (str(path.relative_to(apps.parent)), module)
        for path in apps.rglob("*.py")
        if is_production(path)
        for module in imported_modules(path.read_text(encoding="utf-8"))
        if distributions.get(module, set()) & dev_only
    )


def test_no_app_code_imports_a_library_only_the_dev_group_installs():
    pyproject = tomllib.loads((ROOT / "pyproject.toml").read_text(encoding="utf-8"))
    assert dev_only_imports(ROOT / "apps", dev_only_distributions(pyproject)) == []


def test_a_dev_only_library_in_an_app_module_is_caught_and_in_its_tests_is_not(tmp_path):
    app = tmp_path / "apps" / "shop"
    (app / "tests").mkdir(parents=True)
    (app / "reader.py").write_text("def read():\n    import pytest\n", encoding="utf-8")
    (app / "tests" / "test_reader.py").write_text("import pytest\n", encoding="utf-8")
    pyproject = {"project": {"dependencies": ["django>=6"]}, "dependency-groups": {"dev": ["pytest>=9"]}}
    assert dev_only_imports(tmp_path / "apps", dev_only_distributions(pyproject)) == [("apps/shop/reader.py", "pytest")]
