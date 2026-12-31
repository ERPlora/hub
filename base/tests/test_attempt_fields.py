"""The writes whose input takes the key of the caller's attempt, by the name of its field (``base.attempt_key``): what
the assistant of the browser fills in itself, as a screen does, and never asks of its model."""

from base.attempt_fields import attempt_fields


def test_each_write_says_the_field_its_schema_marks_whatever_its_name():
    fields = attempt_fields()
    assert fields["whatsapp_inbox.message.send"] == ["client_message_id"]
    assert fields["chat.message.send"] == ["client_key"]
    assert fields["email_inbox.message.send"] == ["send_key"]
    assert fields["customer.customer.create"] == ["attempt_key"]
    assert fields["tip.tip.add"] == ["attempt_key"]
    # Its `source_ref` names the order the job prints for, given by the caller: only `job_key` is the attempt's.
    assert fields["printing.job.create"] == ["job_key"]


def test_a_reference_to_a_record_that_exists_is_not_a_key_of_an_attempt():
    fields = attempt_fields()
    # The hold to release, by the reference it was placed with.
    assert "table.hold.release" not in fields
    # A read that looks a sale up by the key it was made with.
    assert "sale.sale.by_idempotency_key" not in fields


def test_only_writes_and_only_their_own_fields():
    assert all(name.count(".") == 2 for name in attempt_fields())
    assert "base.session.me" not in attempt_fields()
