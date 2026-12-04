import json

from runner.protocol import failure, success


def test_a_success_carries_the_outputs():
    assert success([{"type": "text", "text": "hi"}]) == {"ok": True, "outputs": [{"type": "text", "text": "hi"}]}


def test_a_failure_carries_its_kind_message_and_traceback():
    assert failure("code_error", "KeyError: 'total'", "Traceback ...") == {
        "ok": False, "error": {"kind": "code_error", "message": "KeyError: 'total'", "traceback": "Traceback ..."},
    }


def test_a_failure_without_a_traceback_still_has_the_key():
    assert json.dumps(failure("timeout", "stopped")) == (
        '{"ok": false, "error": {"kind": "timeout", "message": "stopped", "traceback": ""}}'
    )
