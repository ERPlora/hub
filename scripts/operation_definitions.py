"""The types of the Hub's operations as one TypeScript declaration file per app, plus an index of every operation.

    uv run python scripts/operation_definitions.py <output folder>

It writes in the output folder:

- ``index.json``: each app with its operations, and the method and the path of each one with what the
  server declares of it: its kind (read or write), and its risk and its description for the assistant, null without one;
- ``<app>.d.ts``: the input and output types of the app's operations, with every type they use, shared ones included.

Then it compiles each file on its own and prints what does not match between the types and
frontend/generated/operations.json, and the size of every file. It exits with 1 when a file does not compile.

It needs the dependencies of the frontend (`pnpm install`) and the settings of the Hub (`.env`), never its database.
"""

import argparse
import json
import os
import re
import statistics
import subprocess
import sys
import tempfile
import textwrap
from collections import defaultdict
from pathlib import Path

import django

ROOT = Path(__file__).resolve().parent.parent
ROUTES = ROOT / "frontend/generated/operations.json"
#: Where the operations declare their types; the library only declares the empty interface they fill in.
FRONTENDS = ("apps", "base", "frontend")
#: The library's modules the types are read from, by hand: the compiler does not emit what it reaches as a dependency,
#: nor read a module that others only augment.
LIBRARY_MODULES = [f"packages/ui/src/{module}/index.ts" for module in ("components", "sdk", "shell")]
LIBRARY_MODULES.append("packages/ui/src/shell/shims.d.ts")
#: Stylesheets and translations give no types and are not among the declarations.
BUNDLER_CONFIG = "export default { external: [/\\.(css|json)$/], treeshake: { moduleSideEffects: false } };\n"
CHARACTERS_PER_TOKEN = 4

DECLARES_OPERATIONS = re.compile(r"""^declare module ['"]@erplora/ui/sdk['"]""", re.M)
#: What a module adds to the types of another of ours: `declare module './orders' { interface OrderOut { … } }`.
ADDITION = re.compile(r"""^declare module ['"](\.[^'"]+)['"] \{\n(.*?)^\}\n""", re.S | re.M)
NAMED_IMPORT = re.compile(r"""^import (?:type )?\{(.*?)\} from ['"](.*?)['"];$""", re.S | re.M)
EXPORTED_TYPE = re.compile(r"^export (?:interface|type) (\w+)", re.M)
AUGMENTATION = re.compile(
    r"""^declare module ['"]@erplora/ui/sdk['"] \{\n {4}interface Operations \{\n(.*?)^ {4}\}\n\}\n""", re.S | re.M
)
MEMBER = re.compile(r"""(?:^ {8}/\*\*.*?\*/\n)?^ {8}['"]((\w+)\.[\w.]+)['"].*?;\n(?! {9})(?! {8}\})""", re.S | re.M)
BUNDLED_OPERATIONS = re.compile(r"^interface Operations_\w+(?:\$\d+)? \{\n(.*?)^\}\n", re.S | re.M)
#: What the library adds to the types of its own dependencies, which the bundler carries along.
FOREIGN_ADDITION = re.compile(r"^declare module .*?^\}\n", re.S | re.M)
BUNDLED_EXPORT = re.compile(r"^export (?:type )?\{.*?\};?\n", re.S | re.M)
COMPILE_ERROR = re.compile(r"^(\w+)\.d\.ts\(.*?\): error (.*)$", re.M)


def run_node(tool: str, *args: str, root: Path, cwd: Path | None = None) -> subprocess.CompletedProcess:
    command = [str(root / "node_modules/.bin" / tool), *args]
    return subprocess.run(command, cwd=cwd or root, capture_output=True, text=True, check=False)


def checked(result: subprocess.CompletedProcess) -> None:
    if result.returncode:
        raise RuntimeError(f"{Path(result.args[0]).name} failed:\n{(result.stdout + result.stderr).strip()}")


def operation_modules(root: Path) -> list[Path]:
    sources = (path for folder in FRONTENDS for path in (root / folder).rglob("*.ts"))
    modules = [(path, path.read_text()) for path in sources if not path.name.endswith(".test.ts")]
    return sorted(path for path, text in modules if DECLARES_OPERATIONS.search(text) or ADDITION.search(text))


def emit_declarations(root: Path, folder: Path) -> None:
    """The declarations of the modules that type operations, and of what they import: never the whole interface's."""
    folder.mkdir(parents=True)
    options = {"noEmit": False, "declaration": True, "emitDeclarationOnly": True, "rootDir": str(root)}
    options |= {"outDir": str(folder), "types": [str(root / "node_modules/vite/client")]}
    files = [str(path) for path in operation_modules(root)]
    files += [str(root / module) for module in LIBRARY_MODULES if (root / module).exists()]
    project = folder / "tsconfig.emit.json"
    config = {"extends": str(root / "tsconfig.app.json"), "compilerOptions": options, "include": [], "files": files}
    project.write_text(json.dumps(config))
    checked(run_node("vue-tsc", "-p", str(project), root=root))


def declaration_files(declarations: Path) -> list[Path]:
    return sorted(path for folder in FRONTENDS for path in (declarations / folder).rglob("*.d.ts"))


def module_path(module: Path, seen_from: Path) -> str:
    path = os.path.relpath(module, seen_from.parent)
    return path if path.startswith(".") else f"./{path}"


def imports_of_addition(body: str, file: Path, target: Path) -> str:
    """The imports the target needs for what a file adds to it: what the file imports or declares and the body names."""
    source = file.read_text()
    names = [
        (name.strip(), Path(os.path.normpath(file.parent / module)) if module.startswith(".") else module)
        for imported, module in NAMED_IMPORT.findall(source)
        for name in imported.split(",")
    ]
    names += [(name, file.with_name(file.name.removesuffix(".d.ts"))) for name in EXPORTED_TYPE.findall(source)]
    known = {name.strip() for imported, _ in NAMED_IMPORT.findall(target.read_text()) for name in imported.split(",")}
    known.update(EXPORTED_TYPE.findall(target.read_text()))
    return "".join(
        f"import type {{ {name} }} from '{module_path(module, target) if isinstance(module, Path) else module}';\n"
        for name, module in names
        if name not in known and re.search(rf"\b{re.escape(name.split()[-1])}\b", body)
    )


def fold_augmentations(declarations: Path) -> None:
    """Write into each module what others add to its types: a bundler does not follow those additions."""
    for file in declaration_files(declarations):
        for module, body in ADDITION.findall(file.read_text()):
            target = Path(os.path.normpath(file.parent / f"{module}.d.ts"))
            imports = imports_of_addition(body, file, target)
            types = re.sub(r"^(?=interface |type )", "export ", textwrap.dedent(body), flags=re.M)
            target.write_text(target.read_text() + imports + types)
        file.write_text(ADDITION.sub("", file.read_text()))


def lift_operations(source: str) -> tuple[str, dict[str, list[str]]]:
    """Turn the operations a file adds to the SDK into one exported interface per app, which a bundler can follow."""
    operations = defaultdict(list)

    def interfaces(block: re.Match) -> str:
        members = defaultdict(list)
        for member in MEMBER.finditer(block[1]):
            members[member[2]].append(member[0])
            operations[member[2]].append(member[1])
        return "".join(
            f"export interface Operations_{app} {{\n{''.join(entries)}}}\n" for app, entries in members.items()
        )

    lifted = AUGMENTATION.sub(interfaces, source)
    if DECLARES_OPERATIONS.search(lifted):
        raise ValueError("a file declares its Operations in a shape this script does not read")
    return lifted, dict(operations)


def tidy(bundle: str) -> str:
    """The bundle with one Operations interface, one line per operation, and no blank lines nor export list."""
    members = [
        " ".join(line.strip() for line in member[0].splitlines())
        for block in BUNDLED_OPERATIONS.finditer(bundle)
        for member in MEMBER.finditer(block[1])
    ]
    types = bundle
    for dropped in (BUNDLED_OPERATIONS, BUNDLED_EXPORT, FOREIGN_ADDITION):
        types = dropped.sub("", types)
    lines = [re.sub(r"^(?: {4})+", lambda indent: " " * (len(indent[0]) // 2), line) for line in types.splitlines()]
    operations = ["export interface Operations {", *(f"  {member}" for member in sorted(members)), "}"]
    return "\n".join([*operations, *(line for line in lines if line.strip())]) + "\n"


def bundle(entry: Path, declarations: Path, root: Path) -> str:
    """The types an entry reaches, in one text; the bundler renames those that share a name."""
    output = entry.with_suffix(".bundle")
    plugin = f"dts={{tsconfig: {json.dumps(str(declarations / 'tsconfig.json'))}}}"
    options = ["--config", str(declarations / "rollup.config.mjs"), "--plugin", plugin, "--format", "es", "--silent"]
    checked(run_node("rollup", str(entry), "--file", str(output), *options, root=root))
    return output.read_text()


def write_apps(declarations: Path, out: Path, root: Path) -> dict[str, list[str]]:
    """Write <app>.d.ts for every app with typed operations, and return the operations of each."""
    typed, imports = defaultdict(list), defaultdict(list)
    fold_augmentations(declarations)
    for file in declaration_files(declarations):
        lifted, operations = lift_operations(file.read_text())
        file.write_text(lifted)
        module = f"./{file.relative_to(declarations)}".removesuffix(".d.ts")
        for app, names in operations.items():
            typed[app] += names
            imports[app].append(f"export type {{ Operations_{app} as Part{len(imports[app])} }} from '{module}';\n")
    library = {"@erplora/ui/*": ["./packages/ui/src/*"]}
    compiler = {"module": "esnext", "moduleResolution": "bundler", "target": "es2022", "types": [], "paths": library}
    (declarations / "tsconfig.json").write_text(json.dumps({"compilerOptions": compiler}))
    (declarations / "rollup.config.mjs").write_text(BUNDLER_CONFIG)
    for app, lines in sorted(imports.items()):
        entry = declarations / f"{app}.entry.d.ts"
        entry.write_text("".join(lines))
        (out / f"{app}.d.ts").write_text(tidy(bundle(entry, declarations, root)))
    return {app: sorted(names) for app, names in sorted(typed.items())}


def declared(operation) -> dict[str, str | None]:
    """What the server says of an operation, as it says it: `ai` is a dict, an `AI` or `INTERNAL`, which says nothing."""
    ai = operation.ai if isinstance(operation.ai, dict) else getattr(operation.ai, "__dict__", {})
    kind = "read" if operation.kind == "query" else "write"
    return {"kind": kind, "risk": ai.get("risk"), "description": ai.get("description")}


def server_operations() -> dict[str, dict[str, str | None]]:
    sys.path.insert(0, str(ROOT))
    os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
    django.setup()
    # Importable only once Django is set up, which is also what fills it.
    from live.operations import registry

    return {name: declared(operation) for name, operation in registry.items()}


def build_index(routes: dict[str, dict[str, str]], server: dict[str, dict]) -> list[dict]:
    apps = defaultdict(list)
    for name, route in sorted(routes.items()):
        operation = {"name": name, "method": route["method"].upper(), "path": route["path"], **server[name]}
        apps[name.partition(".")[0]].append(operation)
    return [{"app": app, "operations": operations} for app, operations in apps.items()]


def kind_mismatches(routes: dict[str, dict[str, str]], server: dict[str, dict]) -> list[str]:
    return [
        f"{name}: {route['method'].upper()}, and the server declares it a {server[name]['kind']}"
        for name, route in sorted(routes.items())
        if (route["method"] == "get") != (server[name]["kind"] == "read")
    ]


def mismatches(routes: dict, typed: set[str]) -> list[str]:
    untyped = [f"{name}: in operations.json, without types" for name in sorted(routes.keys() - typed)]
    return untyped + [f"{name}: typed, not in operations.json" for name in sorted(typed - routes.keys())]


def compile_errors(out: Path, root: Path) -> dict[str, list[str]]:
    """The errors of each file. Every file is a module without imports, so one run checks each on its own."""
    files = sorted(path.name for path in out.glob("*.d.ts"))
    result = run_node("tsc", "--noEmit", "--strict", "--target", "es2022", "--typeRoots", ".", *files, root=root, cwd=out)
    errors = defaultdict(list)
    for app, message in COMPILE_ERROR.findall(result.stdout):
        errors[app].append(message)
    if not errors:
        checked(result)
    return dict(errors)


def size_table(index: int, apps: dict[str, int]) -> str:
    largest = sorted(apps, key=lambda app: (-apps[app], app))
    rows = [("index.json", index), *((f"{app}.d.ts", apps[app]) for app in largest)]
    rows += [("total", index + sum(apps.values())), ("median app", round(statistics.median(apps.values())))]
    lines = [f"{'file':<24}{'characters':>12}{'tokens (est.)':>15}"]
    lines += [f"{name:<24}{size:>12,}{round(size / CHARACTERS_PER_TOKEN):>15,}" for name, size in rows]
    return "\n".join([*lines, f"largest: {', '.join(largest[:5])}"])


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("out", type=Path, help="the output folder; the .d.ts files it already has are replaced")
    out = parser.parse_args(argv).out.resolve()
    out.mkdir(parents=True, exist_ok=True)
    for old in out.glob("*.d.ts"):
        old.unlink()
    routes = json.loads(ROUTES.read_text())
    with tempfile.TemporaryDirectory() as folder:
        declarations = Path(folder).resolve() / "declarations"
        emit_declarations(ROOT, declarations)
        typed = write_apps(declarations, out, ROOT)
    server = server_operations()
    index = json.dumps(build_index(routes, server), ensure_ascii=False, separators=(",", ":"))
    (out / "index.json").write_text(index)

    names = {name for operations in typed.values() for name in operations}
    warnings, errors = mismatches(routes, names) + kind_mismatches(routes, server), compile_errors(out, ROOT)
    print(f"{len(routes)} operations in operations.json, {len(routes.keys() & names)} with types")
    print("\n".join([f"{len(warnings)} warnings", *(f"  {warning}" for warning in warnings)]))
    print(f"{len(typed) - len(errors)} of {len(typed)} files compile on their own")
    print("\n".join(f"  {app}.d.ts: {message}" for app, messages in errors.items() for message in messages))
    print(size_table(len(index), {app: len((out / f"{app}.d.ts").read_text()) for app in typed}))
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
