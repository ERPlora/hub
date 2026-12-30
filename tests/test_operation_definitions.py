"""Tests of scripts/operation_definitions.py: the types of each app's operations as one declaration file per app.

They start from declarations as the compiler emits them, a few lines each; the ones that join them run the real bundler
and compiler of node_modules.
"""

import importlib.util
import json
import re
import subprocess
import sys
from pathlib import Path

import pytest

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


def test_the_file_of_an_app_lists_its_operations_one_per_line_by_name_whatever_the_bundler_calls_each_part():
    bundle = """type Out = 'a' | 'b';
interface Operations_shop$1 {
        /** Reads it. */
        'shop.b.get': {
            /** One line
             * and another. */
            input: Record<string, never>;
            output: Out;
        };
}
interface Operations_shop {
        'shop.c.get': Call<Out>;
}

interface Operations_shop$a {
        'shop.a.get': Call<Out>;
}
export type { Operations_shop as Part0, Operations_shop$a as Part10 };
"""
    assert definitions.tidy(bundle) == """export interface Operations {
  'shop.a.get': Call<Out>;
  'shop.b.get': { /** One line * and another. */ input: Record<string, never>; output: Out; };
  'shop.c.get': Call<Out>;
}
type Out = 'a' | 'b';
"""


def test_operations_in_a_shape_it_does_not_know_stop_the_build():
    source = "declare module '@erplora/ui/sdk' {\n    interface Operations extends Others {\n    }\n}\n"

    with pytest.raises(ValueError, match="Operations"):
        definitions.lift_operations(source)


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

    definitions.write_apps(declarations, out, ROOT)

    assert sorted(path.name for path in out.iterdir()) == ["base.d.ts", "demo.d.ts", "shop.d.ts"]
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
def test_an_app_spread_over_many_files_keeps_every_operation(tmp_path):
    names = [f"shop.part{number}.get" for number in range(40)]
    for number, name in enumerate(names):
        file = tmp_path / f"declarations/apps/shop/frontend/operations/part{number}.d.ts"
        file.parent.mkdir(parents=True, exist_ok=True)
        file.write_text(
            "declare module '@erplora/ui/sdk' {\n    interface Operations {\n"
            f"        '{name}': {{\n            input: string;\n            output: string;\n        }};\n    }}\n}}\nexport {{}};\n"
        )
    out = tmp_path / "out"
    out.mkdir()

    definitions.write_apps(tmp_path / "declarations", out, ROOT)

    lines = [f"  '{name}': {{ input: string; output: string; }};" for name in sorted(names)]
    assert (out / "shop.d.ts").read_text() == "\n".join(["export interface Operations {", *lines, "}"]) + "\n"


def test_an_operation_that_does_not_reach_its_file_stops_the_build(declarations, tmp_path, monkeypatch):
    monkeypatch.setattr(definitions, "bundle", lambda entry, declarations, root: "")

    with pytest.raises(ValueError, match=r"base\.d\.ts lost operations: base\.session\.me"):
        definitions.write_apps(declarations, tmp_path, ROOT)


@needs_node
def test_the_script_replaces_the_files_of_the_folder_and_nothing_else_in_it(declarations, tmp_path, monkeypatch, capsys):
    monkeypatch.setattr(definitions, "emit_declarations", lambda root, folder: declarations.rename(folder))
    out = tmp_path / "out"
    out.mkdir()
    (out / "gone.d.ts").write_text("export {};\n")
    (out / "notes.md").write_text("mine\n")

    code = definitions.main([str(out)])

    assert code == 0
    assert sorted(path.name for path in out.iterdir()) == ["base.d.ts", "demo.d.ts", "notes.md", "shop.d.ts"]
    assert "3 of 3 files compile on their own" in capsys.readouterr().out


@needs_node
def test_a_file_that_does_not_compile_fails_the_build_and_is_told(declarations, tmp_path, monkeypatch, capsys):
    stock = declarations / "apps/shop/frontend/operations/stock.d.ts"
    stock.write_text(STOCK.replace("sku: string", "sku: Missing"))
    monkeypatch.setattr(definitions, "emit_declarations", lambda root, folder: declarations.rename(folder))

    code = definitions.main([str(tmp_path / "out")])

    said = capsys.readouterr().out
    assert code == 1
    assert "2 of 3 files compile on their own" in said
    assert "shop.d.ts: TS2304: Cannot find name 'Missing'." in said


def test_the_script_needs_nothing_but_python():
    script = str(ROOT / "scripts/operation_definitions.py")

    # -S: without the packages of the virtualenv; an empty environment: without settings nor secrets.
    ran = subprocess.run([sys.executable, "-S", script, "--help"], env={}, capture_output=True, text=True, check=False)

    assert ran.returncode == 0, ran.stderr
    assert "pnpm build:definitions" in ran.stdout


#: The operations with a route whose input and output no frontend module declares, so no file gives their types. It only
#: shrinks: a new operation declares its types beside the others of its app, in apps/<id>/frontend/operations/.
UNTYPED = {
    "base.assistant.turn",
    "base.location.list",
    "base.qr_card.page",
    "base.support.attachment",
    "chat.page.qr",
    "combo.combo.renew",
    "combo.combo.set_active",
    "combo.qr.get",
    "expense.folder.list",
    "invoice.invoice.page",
    "invoice.quote.page",
    "online_order.pickup.qr",
    "online_order.qr_code.pdf",
    "online_order.qr_code.print",
    "sale.sale_line.list",
    "tip.rule.get",
    "tip.tip.get",
    "whatsapp_inbox.conversation.flag",
    "whatsapp_inbox.message.get",
    "whatsapp_inbox.message.notify",
}
SOURCE_MEMBER = re.compile(r"""^ {4}['"](\w+(?:\.\w+)+)['"]: """, re.M)


def test_every_operation_with_a_route_has_types_but_the_ones_of_a_list_that_only_shrinks():
    routed = json.loads((ROOT / "frontend/generated/operations.json").read_text()).keys()
    modules = [path.read_text() for path in definitions.operation_modules(ROOT)]
    typed = {name for text in modules for name in SOURCE_MEMBER.findall(text)}

    untyped = routed - typed
    assert sorted(untyped - UNTYPED) == [], "without types: declare them in the app's frontend/operations/"
    assert sorted(UNTYPED - untyped) == [], "typed, or gone: take them off UNTYPED"
