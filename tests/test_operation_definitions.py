"""Tests of scripts/operation_definitions.py: the types of each app's operations as one declaration file per app.

They start from declarations as the compiler emits them, a few lines each; the ones that join them run the real bundler
and compiler of node_modules.
"""

import importlib.util
import json
from pathlib import Path
from types import SimpleNamespace

import pytest
from live.operations import AI, INTERNAL, registry

ROOT = Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location("operation_definitions", ROOT / "scripts" / "operation_definitions.py")
definitions = importlib.util.module_from_spec(spec)
spec.loader.exec_module(definitions)

needs_node = pytest.mark.skipif(
    not (ROOT / "node_modules/rollup-plugin-dts").exists(), reason="needs `pnpm install`: it runs the bundler"
)

ORDERS = """import type { Page } from '../../../../frontend/sdk-types';
import type { Ref } from './fields';
export interface OrderOut {
    id: string;
    /** ISO 8601. */
    placed_at: string;
}
export interface NeverUsed {
    a: number;
}
declare module '@erplora/ui/sdk' {
    interface Operations {
        'shop.order.list': {
            input: Ref;
            output: Page<OrderOut>;
        };
        'shop.order.get': {
            input: Ref;
            output: OrderOut;
        };
    }
}
"""
STOCK = """import type { Tone } from '@erplora/ui/components';
interface Ref {
    sku: string;
    tone: Tone;
}
declare module '@erplora/ui/sdk' {
    interface Operations {
        'shop.stock.set': {
            input: Ref;
            output: Ref;
        };
    }
}
export {};
"""
SHARED = """export interface Page<T> {
    rows: T[];
    total: number;
}
export interface Me {
    name: string;
}
declare module '@erplora/ui/sdk' {
    interface Operations {
        'base.session.me': {
            input: Record<string, never>;
            output: Me;
        };
        'demo.item.list': {
            input: Record<string, never>;
            output: Page<string>;
        };
    }
}
"""
DECLARATIONS = {
    "apps/shop/frontend/operations/orders.d.ts": ORDERS,
    "apps/shop/frontend/operations/stock.d.ts": STOCK,
    "apps/shop/frontend/operations/fields.d.ts": "export interface Ref {\n    id: string;\n}\n",
    "apps/shop/frontend/operations/vat.d.ts": "declare module './orders' {\n    interface OrderOut {\n"
    "        /** The VAT. */\n        vat: string;\n    }\n}\nexport {};\n",
    "frontend/sdk-types.d.ts": SHARED,
    "packages/ui/src/components/index.d.ts": "import './tones.css';\nexport type Tone = 'ok' | 'bad';\n"
    "declare module 'vue-router' {\n    interface RouteMeta {\n        auth?: boolean;\n    }\n}\n",
    "packages/ui/src/sdk/index.d.ts": "export interface Operations {\n}\n",
}
ROUTES = {
    "shop.order.list": {"method": "get", "path": "/api/a/shop/orders"},
    "shop.stock.set": {"method": "post", "path": "/api/a/shop/stock"},
    "shop.order.void": {"method": "post", "path": "/api/a/shop/orders/void"},
}
SERVER = {
    "shop.order.list": {"kind": "read", "risk": None, "description": "Lists the orders."},
    "shop.stock.set": {"kind": "read", "risk": None, "description": None},
    "shop.order.void": {"kind": "write", "risk": "high", "description": "Voids an order."},
}


@pytest.fixture
def declarations(tmp_path):
    for path, text in DECLARATIONS.items():
        file = tmp_path / "declarations" / path
        file.parent.mkdir(parents=True, exist_ok=True)
        file.write_text(text)
    return tmp_path / "declarations"


def test_the_operations_of_a_file_become_an_interface_of_their_app():
    text, operations = definitions.lift_operations(SHARED)

    assert operations == {"base": ["base.session.me"], "demo": ["demo.item.list"]}
    assert "declare module" not in text
    base, demo = text.split("export interface Operations_demo {")
    assert "export interface Operations_base {" in base and "base.session.me" in base
    assert "demo.item.list" in demo and "base.session.me" not in demo


def test_what_a_module_adds_to_the_types_of_another_is_written_into_that_other(tmp_path):
    files = {
        "apps/shop/frontend/operations/orders.d.ts": ORDERS,
        "apps/shop/frontend/lib/notes.d.ts": """import type { OrderOut } from '../operations/orders';
import type { Tone, Shade as Tint } from './tones';
export interface Note {
    text: string;
}
declare module '../operations/orders' {
    interface OrderOut {
        note: Note;
        tone: Tone;
    }
    interface Big extends OrderOut {
        size: number;
    }
}
""",
    }
    for path, text in files.items():
        file = tmp_path / path
        file.parent.mkdir(parents=True, exist_ok=True)
        file.write_text(text)

    definitions.fold_augmentations(tmp_path)

    assert "declare module" not in (tmp_path / "apps/shop/frontend/lib/notes.d.ts").read_text()
    orders = (tmp_path / "apps/shop/frontend/operations/orders.d.ts").read_text()
    assert orders.startswith(ORDERS)
    assert orders.removeprefix(ORDERS) == """import type { Tone } from '../lib/tones';
import type { Note } from '../lib/notes';
export interface OrderOut {
    note: Note;
    tone: Tone;
}
export interface Big extends OrderOut {
    size: number;
}
"""


def test_a_file_without_operations_stays_as_it_is():
    source = "export interface Ref {\n    id: string;\n}\n"

    assert definitions.lift_operations(source) == (source, {})


def test_an_operation_written_on_one_line_or_with_its_comment_is_read_whole():
    source = """declare module "@erplora/ui/sdk" {
    interface Operations {
        /** Reads it. */
        'shop.a.get': Call<In, Out>;
        "shop.b.get": {
            input: {
                id: string;
            };
            output: Out;
        };
    }
}
"""
    text, operations = definitions.lift_operations(source)

    assert operations == {"shop": ["shop.a.get", "shop.b.get"]}
    assert "/** Reads it. */" in text


def test_operations_in_a_shape_it_does_not_know_stop_the_build():
    source = "declare module '@erplora/ui/sdk' {\n    interface Operations extends Others {\n    }\n}\n"

    with pytest.raises(ValueError, match="Operations"):
        definitions.lift_operations(source)


def test_the_index_gives_each_operation_its_route_and_what_the_server_says_of_it():
    index = definitions.build_index(ROUTES, SERVER)

    assert index == [
        {
            "app": "shop",
            "operations": [
                {
                    "name": "shop.order.list",
                    "method": "GET",
                    "path": "/api/a/shop/orders",
                    "kind": "read",
                    "risk": None,
                    "description": "Lists the orders.",
                },
                {
                    "name": "shop.order.void",
                    "method": "POST",
                    "path": "/api/a/shop/orders/void",
                    "kind": "write",
                    "risk": "high",
                    "description": "Voids an order.",
                },
                {
                    "name": "shop.stock.set",
                    "method": "POST",
                    "path": "/api/a/shop/stock",
                    "kind": "read",
                    "risk": None,
                    "description": None,
                },
            ],
        }
    ]


def test_an_operation_whose_method_does_not_say_its_kind_is_told():
    assert definitions.kind_mismatches(ROUTES, SERVER) == ["shop.stock.set: POST, and the server declares it a read"]


@pytest.mark.parametrize(
    ("ai", "description", "risk"),
    [
        ({"description": "Voids it.", "risk": "high", "asks": {}}, "Voids it.", "high"),
        ({"description": "Reads it."}, "Reads it.", None),
        (AI("Closes it.", risk="high"), "Closes it.", "high"),
        (INTERNAL, None, None),
    ],
)
def test_what_an_operation_declares_for_the_assistant_is_read_in_each_of_its_shapes(ai, description, risk):
    operation = SimpleNamespace(kind="command", ai=ai)

    assert definitions.declared(operation) == {"kind": "write", "risk": risk, "description": description}


def test_the_operations_of_the_server_come_from_its_registry():
    server = definitions.server_operations()

    assert server["demo.item.list"]["kind"] == "read"
    assert server["demo.item.create"]["kind"] == "write"
    assert server.keys() == registry.keys()


def test_operations_without_types_or_without_a_route_are_both_told():
    typed = {"shop.order.list", "shop.stock.set", "shop.ghost.get"}

    assert definitions.mismatches(ROUTES, typed) == [
        "shop.order.void: in operations.json, without types",
        "shop.ghost.get: typed, not in operations.json",
    ]


def test_the_sizes_give_every_file_the_total_the_median_and_the_five_largest():
    table = definitions.size_table(100, {"a": 400, "b": 80, "c": 40, "d": 4000, "e": 200, "f": 120})

    assert "index.json 100 25" in " ".join(table.split())
    assert "d.d.ts 4,000 1,000" in " ".join(table.split())
    assert "total 4,940 1,235" in " ".join(table.split())
    assert "median app 160 40" in " ".join(table.split())
    assert "largest: d, a, e, f, b" in table


@needs_node
def test_only_the_modules_with_operations_and_what_they_import_are_emitted(tmp_path):
    root, folder = tmp_path / "hub", tmp_path / "declarations"
    sources = {
        "tsconfig.app.json": '{ "extends": "./base.json" }',
        "base.json": '{ "compilerOptions": { "noEmit": true, "target": "es2022", "module": "esnext",'
        ' "moduleResolution": "bundler", "skipLibCheck": true,'
        ' "paths": { "@erplora/ui/sdk": ["./packages/ui/src/sdk/index.ts"] } } }',
        "packages/ui/src/sdk/index.ts": "export interface Operations {}\n",
        "apps/shop/frontend/operations.ts": "import type { Ref } from './fields';\n"
        "declare module '@erplora/ui/sdk' {\n  interface Operations {\n"
        "    'shop.a.get': { input: Ref; output: Ref };\n  }\n}\n",
        "apps/shop/frontend/fields.ts": "export interface Ref {\n  id: string;\n}\n",
        "apps/shop/frontend/vat.ts": "declare module './fields' {\n  interface Ref {\n    vat: string;\n  }\n}\nexport {};\n",
        "apps/shop/frontend/screen.ts": "export const screen = 1;\n",
        "apps/shop/frontend/operations.test.ts": "declare module '@erplora/ui/sdk' {}\nexport {};\n",
    }
    for path, text in sources.items():
        file = root / path
        file.parent.mkdir(parents=True, exist_ok=True)
        file.write_text(text)
    (root / "node_modules").mkdir()
    for tool in (".bin", "vite", "vue-tsc"):
        (root / "node_modules" / tool).symlink_to(ROOT / "node_modules" / tool)

    definitions.emit_declarations(root, folder)

    emitted = sorted(str(path.relative_to(folder)) for path in (folder / "apps").rglob("*.d.ts"))
    assert emitted == ["apps/shop/frontend/fields.d.ts", "apps/shop/frontend/operations.d.ts", "apps/shop/frontend/vat.d.ts"]
    assert definitions.lift_operations((folder / emitted[1]).read_text())[1] == {"shop": ["shop.a.get"]}


@needs_node
def test_each_app_gets_one_file_that_stands_on_its_own(declarations, tmp_path):
    out = tmp_path / "out"
    out.mkdir()

    typed = definitions.write_apps(declarations, out, ROOT)

    assert typed == {
        "base": ["base.session.me"],
        "demo": ["demo.item.list"],
        "shop": ["shop.order.get", "shop.order.list", "shop.stock.set"],
    }
    shop = (out / "shop.d.ts").read_text()
    assert "import" not in shop and "export {" not in shop and "vue-router" not in shop and "\n\n" not in shop
    assert shop.count("interface Operations {") == 1
    assert "'shop.order.list': { input: Ref$1; output: Page<OrderOut>; };" in shop
    assert "/** ISO 8601. */" in shop
    assert "  /** The VAT. */\n  vat: string;" in shop
    assert "interface Page<T> {" in shop
    assert "type Tone = 'ok' | 'bad';" in shop
    assert "NeverUsed" not in shop
    assert "base.session.me" not in (out / "demo.d.ts").read_text()
    assert definitions.compile_errors(out, ROOT) == {}


@needs_node
def test_a_file_that_misses_a_type_is_named_with_its_error(tmp_path):
    (tmp_path / "good.d.ts").write_text("export interface Operations {\n  'good.a.get': { input: string; };\n}\n")
    (tmp_path / "bad.d.ts").write_text("export interface Operations {\n  'bad.a.get': { input: Missing; };\n}\n")

    errors = definitions.compile_errors(tmp_path, ROOT)

    assert list(errors) == ["bad"]
    assert "Missing" in errors["bad"][0]


@needs_node
def test_the_script_writes_the_files_and_tells_sizes_and_mismatches(declarations, tmp_path, monkeypatch, capsys):
    routes = tmp_path / "operations.json"
    routes.write_text(json.dumps(ROUTES))
    monkeypatch.setattr(definitions, "ROUTES", routes)
    monkeypatch.setattr(definitions, "server_operations", lambda: SERVER)
    monkeypatch.setattr(definitions, "emit_declarations", lambda root, folder: declarations.rename(folder))

    code = definitions.main([str(tmp_path / "out")])

    said = capsys.readouterr().out
    assert code == 0
    assert sorted(path.name for path in (tmp_path / "out").iterdir()) == [
        "base.d.ts",
        "demo.d.ts",
        "index.json",
        "shop.d.ts",
    ]
    assert json.loads((tmp_path / "out/index.json").read_text())[0]["app"] == "shop"
    assert "shop.order.void: in operations.json, without types" in said
    assert "shop.stock.set: POST, and the server declares it a read" in said
    assert "3 of 3 files compile on their own" in said
    assert "median app" in said
