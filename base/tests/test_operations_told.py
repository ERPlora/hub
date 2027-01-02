"""What a model is told of the catalogue of operations (``base.operations_told``): the index and an app's contracts."""

import json

import pytest
from live.errors import NotFound, OperationError
from live.operations import registry

from base import api_docs, operations_catalog, operations_told
from base.assistant.tools import NOT_FROM_CHAT
from base.operations_told import MAX_CHARS, MAX_PURPOSE, Catalog
from base.weekdays import numbering

ROUTE = {"method": "get", "path": "/api/x"}


def contract(name: str, *, kind: str = "query", route: dict | None = ROUTE, description: str = "") -> dict:
    empty = {"properties": {}, "title": "NoInput", "type": "object"}
    return {
        "name": name, "kind": kind, "permission": "reservation.view", "route": route, "description": description,
        "input": empty, "output": empty,
    }


def by_app(*contracts: dict) -> list[tuple[str, dict[str, dict]]]:
    apps: dict[str, dict] = {}
    for one in contracts:
        apps.setdefault(one["name"].split(".")[0], {})[one["name"]] = one
    return list(apps.items())


def catalog_of(*contracts: dict) -> Catalog:
    return Catalog(by_app(*contracts))


@pytest.fixture
def catalog() -> Catalog:
    return catalog_of(
        contract("base.file.delete", kind="command"),
        contract("reservation.availability.day"),
        contract("reservation.reservation.cancel", kind="command"),
        contract("reservation.reservation.create", kind="command"),
        contract("reservation.reservation.list"),
        contract("reservation.reservation.find", route=None),
        contract("reservation.waitlist.list"),
        contract("reservation.hidden.sweep", kind="command", route=None),
        contract("sale.sale.create", kind="command"),
    )


@pytest.fixture(scope="module")
def ours() -> Catalog:
    return operations_told.current()


# ── The index ────────────────────────────────────────────────────────────────────────────────────────────────────


def test_the_index_has_a_line_per_app_on_with_a_mark_on_what_writes_and_on_the_apps_with_help(catalog):
    assert catalog.index({"base", "reservation", "not_there"}, helped={"reservation", "sale"}).split("\n") == [
        operations_told.HELP_NOTE,
        "base: file(delete!)",
        "reservation: availability(day); reservation(cancel!, create!, list); waitlist(list) [help]",
    ]


def test_the_note_on_the_mark_says_how_the_help_is_read():
    assert "`base.help.get`" in operations_told.HELP_NOTE and "[help]" in operations_told.HELP_NOTE


def test_without_an_app_with_help_the_index_does_not_speak_of_it(catalog):
    assert catalog.index({"base"}, helped={"sale"}) == "base: file(delete!)"


def test_the_index_of_every_app_leaves_room_for_the_rest(ours):
    """erplora.com takes 30,000 characters with the screens and the names of the apps behind it, which take up to 17,000
    (``assistant-browser.test.ts``): past that, it answers nothing in that business."""
    assert len(ours.index({*ours._apps}, helped={*ours._apps})) <= 13_000


def test_what_is_never_done_from_the_chat_is_neither_in_the_index_nor_told(ours):
    """Emptying the business and taking a copy of it with them: the person does both on their screen."""
    [platform] = ours.index({"base"}, helped=()).split("\n")
    assert "hub(dump_link, dumps)" in platform and "blueprint(import!, inspect!, list)" in platform
    told = ours.describe("base", sorted(NOT_FROM_CHAT))
    assert told["operations"] == {}
    assert told["notes"] == [f"Not an operation of this app: {name}" for name in sorted(NOT_FROM_CHAT)]
    assert not [one for one in told["choose_from"] if one.startswith(tuple(NOT_FROM_CHAT))]


def test_no_app_offers_what_is_never_done_from_the_chat(ours):
    """The index is all the assistant of the browser may call: the secrets of every app stay out of it too."""
    offered = {name for operations in ours._apps.values() for name in operations}
    assert offered & set(NOT_FROM_CHAT) == set()


# ── An app's contracts ───────────────────────────────────────────────────────────────────────────────────────────


def names(told: dict) -> list[str]:
    return list(told["operations"])


#: The operations of the app ``reservation`` of ``catalog`` as the index names them, with no description.
RESERVATION = [
    "reservation.availability.day", "reservation.reservation.cancel!", "reservation.reservation.create!",
    "reservation.reservation.list", "reservation.waitlist.list",
]


def test_an_app_is_told_whole_without_what_has_no_route(catalog):
    told = catalog.describe("reservation", [])
    assert names(told) == [
        "reservation.availability.day", "reservation.reservation.cancel", "reservation.reservation.create",
        "reservation.reservation.list", "reservation.waitlist.list",
    ]
    assert (told["notes"], told["choose_from"]) == ([], [])


def test_a_contract_goes_without_its_name_permission_nor_automatic_titles(ours):
    told = ours.describe("appointment", ["appointment.appointment.create"])["operations"]["appointment.appointment.create"]
    assert set(told) == {"kind", "route", "description", "input", "output", "tasks"}
    assert told["input"]["required"] == ["services", "start"]
    assert "title" not in told["input"] and "title" not in told["input"]["$defs"]["ServiceRefIn"]
    assert "title" not in told["input"]["properties"]["notes"]
    assert told["input"]["properties"]["notes"]["maxLength"] == 2000
    # What the app calls it is no automatic title.
    assert told["input"]["properties"]["confirm_overlap"]["title"] == "Book even if it overlaps"


def test_a_contract_has_only_what_json_schema_says():
    one = contract("task.task.create")
    one["input"] = {
        "type": "object", "a_new_mark": True, "required": ["money"], "additionalProperties": False,
        "properties": {
            "money": {"type": "integer", "money": True, "minimum": 0, "description": "In cents."},
            "refers": {"refers": {"read": "task.person.find"}, "anyOf": [{"format": "uuid", "own_words": True}]},
            "extra": {"type": "object", "default": {"money": 1}, "patternProperties": {"^refers$": {"colour": 1}}},
        },
    }
    [told] = catalog_of(one).describe("task", [])["operations"].values()
    assert told["input"] == {
        "type": "object", "required": ["money"], "additionalProperties": False,
        "properties": {
            "money": {"type": "integer", "minimum": 0, "description": "In cents. Minor units: 2500 is 25.00."},
            "refers": {"anyOf": [{"format": "uuid"}]},
            "extra": {"type": "object", "default": {"money": 1}, "patternProperties": {"^refers$": {}}},
        },
    }


PRICE = {"type": "integer", "money": True, "title": "Price"}


def test_an_amount_says_its_unit_to_send_it_and_that_it_is_read_in_its_currency():
    """hub#5400: `"price": {"type": "integer"}`, and 2500 was told as «2.500 €»."""
    one = contract("shop.item.update", kind="command")
    one["input"] = {
        "type": "object",
        "properties": {"price": PRICE, "tip": {"anyOf": [PRICE, {"type": "null"}]}, "tips": {"type": "array", "items": PRICE}},
    }
    one["output"] = {"type": "object", "$defs": {"Line": {"properties": {"total": PRICE | {"description": "Its total."}}}}}
    told = catalog_of(one).describe("shop", [])["operations"]["shop.item.update"]
    sent = {"type": "integer", "description": operations_told.SENT_AMOUNT}
    assert told["input"]["properties"] == {
        "price": sent, "tip": {"anyOf": [sent, {"type": "null"}]}, "tips": {"type": "array", "items": sent},
    }
    assert told["output"]["$defs"]["Line"]["properties"]["total"]["description"] == f"Its total. {operations_told.READ_AMOUNT}"


def _pairs(written: object, told: object):
    """Each schema of ``written`` beside what is told of it."""
    if isinstance(written, dict) and isinstance(told, dict):
        yield written, told
        for key in written.keys() & told.keys():
            yield from _pairs(written[key], told[key])
    elif isinstance(written, list) and isinstance(told, list):
        for one, said in zip(written, told, strict=True):
            yield from _pairs(one, said)


def _served(ours: Catalog):
    """Every contract of the Hub with a route: its name, its side and each schema of it beside what is told."""
    for app, written in operations_catalog.contracts_by_app():
        for name, contract_told in ours._texts[app].items():
            for side in ("input", "output"):
                yield name, side, _pairs(written[name][side], json.loads(contract_told)[side])


def test_every_amount_of_the_hub_is_told_with_its_unit(ours):
    units = {"input": operations_told.SENT_AMOUNT, "output": operations_told.READ_AMOUNT}
    seen, without = 0, []
    for name, side, pairs in _served(ours):
        for written, told in pairs:
            if written.get("money") is True:
                seen += 1
                if not told.get("description", "").endswith(units[side]):
                    without.append((name, side, written))
    assert without == []
    assert seen > 500


def test_every_day_of_the_week_of_the_hub_says_which_day_each_number_is(ours):
    """hub#5403: `"day_of_week": {"enum": [0, …, 6]}`, and the 2 of a Wednesday was told as a Tuesday."""
    seen, without = 0, []
    for name, side, pairs in _served(ours):
        for _, told in pairs:
            if numbering(told):
                seen += 1
                if "Monday" not in told.get("description", ""):
                    without.append((name, side, told))
    assert without == []
    assert seen > 20


def test_a_charge_tells_the_number_of_the_sale_from_the_one_of_its_ticket(ours):
    """Asked for the ticket just charged, the number of the sale was said to be the ticket's."""
    told = json.dumps(ours.describe("sale", ["sale.complete"]))
    assert "The sale's number, AAAAMMDD-NNNN; not its ticket's, which is `invoice_number`." in told


def test_a_contract_is_told_the_same_whatever_order_the_code_says_its_keys_in():
    one = contract("task.task.create")
    one["input"] = {"type": "object", "properties": {"b": {"type": "string"}, "a": {"type": "integer", "description": "A."}}}
    backwards = {key: value for key, value in reversed(one.items())}
    backwards["input"] = {"properties": {"a": {"description": "A.", "type": "integer"}, "b": {"type": "string"}}, "type": "object"}
    told, again = (json.dumps(catalog_of(said).describe("task", [])) for said in (one, backwards))
    assert told == again
    [contract_told] = json.loads(told)["operations"].values()
    assert list(contract_told) == sorted(contract_told)
    assert list(contract_told["input"]["properties"]) == ["a", "b"]


#: A contract of one datum and its example, with the words of both.
def shown(name: str, *, description: str = "Books a table.", called: str = "Lucía") -> dict:
    one = contract(name, kind="command", description=description)
    one["input"] = {
        "type": "object", "examples": [{"guest": called}],
        "properties": {"guest": {"type": "string", "description": "Who comes.", "examples": ["Marta"]}},
    }
    return one


def test_the_words_and_the_examples_of_a_contract_reach_the_model():
    [told] = catalog_of(shown("task.task.create")).describe("task", [])["operations"].values()
    assert told["description"] == "Books a table."
    assert told["input"]["examples"] == [{"guest": "Lucía"}]
    assert told["input"]["properties"]["guest"] == {
        "type": "string", "description": "Who comes.", "examples": ["Marta"],
    }


def test_when_the_examples_do_not_fit_the_contracts_are_told_without_them():
    long = "x" * (MAX_CHARS // 2)
    catalog = catalog_of(shown("task.task.create", called=long), shown("task.task.update", called=long))
    told = catalog.describe("task", [])
    assert (names(told), told["notes"]) == (["task.task.create", "task.task.update"], [])
    for one in told["operations"].values():
        assert one["description"] == "Books a table."
        assert one["input"]["properties"] == {"guest": {"type": "string", "description": "Who comes."}}
        assert "examples" not in one["input"]
    # One alone keeps its own.
    assert catalog.describe("task", ["create"])["operations"]["task.task.create"]["input"]["examples"]


TASKS = [{"id": "TASK-F01", "title": "Create a task"}]


def test_the_tasks_a_contract_takes_part_in_reach_the_model(ours):
    one = shown("task.task.create") | {"tasks": TASKS}
    [told] = catalog_of(one).describe("task", [])["operations"].values()
    assert told["tasks"] == TASKS
    confirm = ours.describe("appointment", ["confirm"])["operations"]["appointment.appointment.confirm"]
    assert {"id": "APPOINTMENT-F03", "title": "Confirm a pending appointment"} in confirm["tasks"]


def test_when_the_examples_do_not_fit_their_tasks_are_told_all_the_same():
    long = "x" * (MAX_CHARS // 2)
    catalog = catalog_of(
        *(shown(name, called=long) | {"tasks": TASKS} for name in ("task.task.create", "task.task.update")),
    )
    told = catalog.describe("task", [])
    assert all("examples" not in one["input"] and one["tasks"] == TASKS for one in told["operations"].values())


def test_the_tasks_count_in_what_fits_at_once():
    many = [{"id": f"TASK-F{number:02d}", "title": "x" * 100} for number in range(MAX_CHARS // 200)]
    catalog = catalog_of(
        *(contract(name) | {"tasks": many} for name in ("task.task.create", "task.task.update")),
    )
    assert catalog.describe("task", [])["notes"] == [operations_told.TOO_LONG]


def test_a_datum_called_examples_is_told_when_the_examples_are_not():
    one = shown("task.task.create", called="x" * MAX_CHARS)
    one["input"]["properties"]["examples"] = {"type": "array", "description": "Its own.", "examples": [["a"]]}
    [told] = catalog_of(one).describe("task", [])["operations"].values()
    assert "examples" not in told["input"]
    assert told["input"]["properties"]["examples"] == {"type": "array", "description": "Its own."}


def test_no_contract_of_the_hub_carries_a_mark_of_the_assistant_of_the_server(ours):
    told = json.dumps(ours.describe("appointment", ["appointment.appointment.create"]))
    assert all(f'"{mark}":' not in told for mark in ("refers", "name_of", "as_said", "unless", "money"))
    assert '"description": "The professional\'s name (e.g. Ana)."' in told


def test_a_datum_called_title_and_an_example_with_one_are_kept():
    one = contract("task.task.create")
    one["input"] = {
        "title": "TaskIn", "type": "object",
        "properties": {"title": {"title": "Title", "type": "string"}, "extra": {"title": "Extra", "default": {"title": "x"}}},
    }
    [told] = catalog_of(one).describe("task", [])["operations"].values()
    assert told["input"] == {
        "type": "object", "properties": {"title": {"type": "string"}, "extra": {"default": {"title": "x"}}},
    }


@pytest.mark.parametrize(
    ("said", "meant"),
    [
        ("reservation.reservation.create", ["reservation.reservation.create"]),
        ("reservation.reservation.create!", ["reservation.reservation.create"]),
        ("reservation.create", ["reservation.reservation.create"]),
        ("reservation(create!, list)", ["reservation.reservation.create", "reservation.reservation.list"]),
        ("reservation.waitlist", ["reservation.waitlist.list"]),
        ("waitlist", ["reservation.waitlist.list"]),
        ("reservation", ["reservation.reservation.cancel", "reservation.reservation.create", "reservation.reservation.list"]),
        ("cancel!", ["reservation.reservation.cancel"]),
        ("reservation.day", ["reservation.availability.day"]),
    ],
)
def test_an_operation_is_named_as_the_index_groups_it_or_by_what_only_one_has(catalog, said, meant):
    told = catalog.describe("reservation", [said])
    assert (names(told), told["notes"]) == (meant, [])
    assert told["choose_from"] == [one for one in RESERVATION if one.removesuffix("!") not in meant]


def test_a_name_of_several_or_of_none_is_told_and_the_others_are_read_all_the_same(catalog):
    told = catalog.describe("reservation", ["list", "availability", "nothing.get", "reservation.hidden.sweep"])
    assert names(told) == ["reservation.availability.day"]
    assert told["notes"] == [
        '"list" may be reservation.reservation.list, reservation.waitlist.list: name one of them.',
        "Not an operation of this app: nothing.get",
        "Not an operation of this app: reservation.hidden.sweep",
    ]
    assert told["choose_from"] == [one for one in RESERVATION if one != "reservation.availability.day"]


def test_when_none_is_one_the_operations_of_the_app_come_to_choose_from(catalog):
    told = catalog.describe("reservation", ["nothing"])
    assert (told["operations"], told["notes"]) == ({}, ["Not an operation of this app: nothing"])
    assert told["choose_from"] == RESERVATION


@pytest.mark.parametrize("said", [[], ["shop.item.list", "shop.item.read"]])
def test_too_long_to_tell_at_once_is_the_list_to_choose_fewer_from(said):
    half = "x" * (MAX_CHARS // 2)
    shop = catalog_of(
        *(contract(name, description=half) for name in ("shop.item.list", "shop.item.read")),
    )
    told = shop.describe("shop", said)
    cut = "x" * (MAX_PURPOSE - 1) + "…"
    assert (told["operations"], told["choose_from"]) == ({}, [f"shop.item.list — {cut}", f"shop.item.read — {cut}"])
    assert told["notes"] == [operations_told.TOO_LONG]
    assert names(shop.describe("shop", ["read"])) == ["shop.item.read"]


def test_one_operation_alone_is_always_told():
    shop = catalog_of(contract("shop.item.list", description="x" * MAX_CHARS))
    assert names(shop.describe("shop", ["shop.item.list"])) == ["shop.item.list"]


# ── What the app's other operations are for ─────────────────────────────────────────────────────────────────────


def test_beside_the_contracts_named_come_the_other_operations_of_the_app_with_what_each_is_for():
    shop = catalog_of(
        contract("shop.item.list", description="The items on sale.\n\nPaged, newest first."),
        contract("shop.item.read"),
        contract(
            "shop.item.renew", kind="command",
            description="Change the items of a shelf to those of a photo,\nin one write. The others go.",
        ),
    )
    told = shop.describe("shop", ["shop.item.list"])
    assert names(told) == ["shop.item.list"]
    assert told["choose_from"] == [
        "shop.item.read", "shop.item.renew! — Change the items of a shelf to those of a photo, in one write.",
    ]


@pytest.mark.parametrize(
    ("description", "purpose"),
    [
        ("Cancel a reservation. Its table is freed.", "Cancel a reservation."),
        ("Cancel a reservation\nof a table.", "Cancel a reservation of a table."),
        ("Cancel a reservation\n\nIts table is freed.", "Cancel a reservation"),
        ("A version 1.5 of it.", "A version 1.5 of it."),
        ("word " * MAX_PURPOSE, ("word " * MAX_PURPOSE)[: MAX_PURPOSE - 1].rstrip() + "…"),
    ],
)
def test_what_an_operation_is_for_is_the_first_sentence_of_its_description_on_one_short_line(description, purpose):
    shop = catalog_of(contract("shop.item.list"), contract("shop.item.cancel", description=description))
    assert shop.describe("shop", ["list"])["choose_from"] == [f"shop.item.cancel — {purpose}"]


@pytest.mark.parametrize("app", ["nothing", "index", "../operations/base"])
def test_an_app_that_is_not_in_the_catalogue_is_not_found(catalog, app):
    with pytest.raises(NotFound) as caught:
        catalog.describe(app, [])
    assert caught.value.code == "base.operations_app_missing"


# ── Once per process ─────────────────────────────────────────────────────────────────────────────────────────────


def built_as(monkeypatch, build) -> None:
    """A process that has not worked the catalogue out yet, whose code is what ``build`` says; the process's own comes
    back after the test."""
    monkeypatch.setattr(operations_told._current, "_kept", None)
    monkeypatch.setattr(operations_told._current, "_retry_at", None)
    monkeypatch.setattr(operations_catalog, "contracts_by_app", build)


def test_the_catalogue_is_worked_out_from_the_code_the_first_time_and_kept_while_the_process_lives(monkeypatch):
    built = []

    def build() -> list:
        built.append(True)
        return by_app(contract("shop.item.list"))

    built_as(monkeypatch, build)
    first = operations_told.current()
    assert operations_told.current() is first
    assert built == [True]
    assert first.index({"shop"}, helped=set()) == "shop: item(list)"


def test_a_catalogue_that_cannot_be_worked_out_is_refused_as_missing_and_not_tried_at_every_request(monkeypatch):
    tried = []

    def build() -> list:
        tried.append(True)
        raise operations_catalog.OperationsCatalogError("shop.item.list cannot be written as JSON")

    built_as(monkeypatch, build)
    for _ in range(3):
        with pytest.raises(OperationError) as refused:
            operations_told.current()
        assert refused.value.code == "base.operations_catalog_missing"
    assert tried == [True]


def test_every_operation_with_a_route_of_the_api_but_those_never_done_from_the_chat_is_told_with_its_contract(ours):
    """What ``base.operation.index`` lists of every app is what ``base.operation.describe`` tells, one by one."""
    listed = {name for names in ours._apps.values() for name in names}
    assert listed == {name for name in api_docs.routes() if name in registry} - set(NOT_FROM_CHAT)
    told = {name: ours.describe(app, [name])["operations"][name] for app, names in ours._apps.items() for name in names}
    assert {
        name
        for name, one in told.items()
        if one["route"] != api_docs.routes()[name]
        or one["kind"] != registry[name].kind
        or not {"description", "input", "output", "tasks"} <= set(one)
    } == set()


# ── Some operations, of any app ──────────────────────────────────────────────────────────────────────────────────


def test_some_operations_are_told_by_name_whatever_their_app(catalog):
    told = catalog.contracts(["sale.sale.create", "base.file.delete", "reservation.reservation.find", "gone.thing.create"])
    assert {name: contract["kind"] for name, contract in told.items()} == {"sale.sale.create": "command", "base.file.delete": "command"}
    assert set(told["sale.sale.create"]) == {"kind", "route", "description", "input", "output"}
