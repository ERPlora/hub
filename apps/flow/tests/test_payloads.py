"""What the events of an app send, read from its writes (``apps/flow/payloads.py``): an event declares no schema, so the
data it brings are the keys of every payload its app's ``services`` (a file or a package) gives ``record_event``. The
catalog tells the assistant these data for an event that has not happened in the business yet (FLOW-F17)."""

from types import SimpleNamespace

from apps.flow.payloads import PayloadReader, sent

SAMPLE = '''
SLOT = ("date", "time")


def _payload(item):
    return {"id": item.id, "nested": {"inner": 1}}


def _event(ctx, name, item, **extra):
    record_event(ctx, name, {"number": item.number, **extra})


def _send(ctx, name, payload):
    record_event(ctx, name, payload)


def notify(ctx, item, person, flag):
    record_event(ctx, "a.b.notified", {"person": person, "flag": flag})
    _event(ctx, "a.b.carried", item, who=person, by=flag)


def create(ctx, item, changes):
    person = {"deep": 1}
    notify(ctx, item, person, True)
    _event(ctx, "a.b.created", item, by_keyword=1, **{"spread": 2})
    _send(ctx, "a.b.sent", {"passed": 1})
    record_event(ctx, "a.b.listed", {"rows": [1, 2], "when": None})
    record_event(ctx, "a.b.called", _payload(item) | dict(merged=1))
    built, other = {"unpacked": 1}, 2
    built["indexed"] = 1
    built.update({"updated": 1})
    built |= {"or_ed": 1}
    built.setdefault("defaulted", 1)
    record_event(ctx, "a.b.built", built)
    told = {field: value for field, value in changes.items() if field in (*SLOT, "guest")}
    record_event(ctx, "a.b.told", {"id": 1, **told})
    record_event(ctx, "a.b.unknown", payload_from_elsewhere())
'''


def test_the_reader_follows_every_way_a_module_builds_a_payload():
    reader = PayloadReader(SAMPLE, "sample.py")
    assert set(reader.keys) == {
        "number", "by_keyword", "spread", "passed", "when", "id", "nested", "nested.inner", "merged",
        "unpacked", "indexed", "updated", "or_ed", "defaulted", "date", "time", "guest",
        "person", "person.deep", "flag", "who", "who.deep", "by",
    }  # fmt: skip
    assert reader.unread == ["sample.py:37: payload_from_elsewhere()"]


def test_each_event_brings_what_its_own_calls_send_and_not_what_a_shared_helper_sends_for_another():
    """``_event`` records both «carried» and «created»: each brings what its own call passes it, never the other's."""
    assert PayloadReader(SAMPLE, "sample.py").brought == {
        "a.b.notified": {"person", "person.deep", "flag"},
        "a.b.carried": {"number", "who", "who.deep", "by"},
        "a.b.created": {"number", "by_keyword", "spread"},
        "a.b.sent": {"passed"},
        "a.b.listed": {"when"},
        "a.b.called": {"id", "nested", "nested.inner", "merged"},
        "a.b.built": {"unpacked", "indexed", "updated", "or_ed", "defaulted"},
        "a.b.told": {"id", "date", "time", "guest"},
        "a.b.unknown": set(),
    }


def test_the_payloads_of_a_module_whose_services_is_a_package_are_read_from_every_module_of_it(tmp_path, monkeypatch):
    services = tmp_path / "services"
    services.mkdir()
    (services / "__init__.py").write_text("from . import order, stock\n")
    (services / "order.py").write_text('def create(ctx, item):\n    record_event(ctx, "shop.order.created", _row(item))\n')
    (services / "stock.py").write_text('def _row(item):\n    return {"number": item.number}\n')
    shop = SimpleNamespace(label="shop", name="shop", path=str(tmp_path))
    monkeypatch.setattr("apps.flow.payloads.apps.get_app_config", lambda label: shop)

    assert sent("shop.order.created") == frozenset({"number"})
    assert sent("shop.order.gone") == frozenset()


def test_an_event_of_an_app_the_hub_does_not_have_sends_nothing():
    assert sent("oldapp.thing.done") == frozenset()


def test_what_a_low_stock_notice_and_a_cancelled_appointment_send():
    # Positive control over the real apps: a helper that records several events gives each only its own data.
    assert {"name", "sku", "current_quantity", "low_stock_threshold", "crossing"} <= sent("inventory.stock.threshold_crossed")
    cancelled = sent("appointment.appointment.cancelled")
    assert {"id", "customer_id", "start", "by_customer"} <= cancelled
    assert "customer_name" not in cancelled
