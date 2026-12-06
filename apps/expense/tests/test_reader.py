"""The reading's work in the worker's threads: what the assistant is asked and what each refusal of the gateway leaves
as the reason a document was not read."""

import pytest

from apps.expense import reader


def test_the_document_goes_with_its_name_beside_it():
    part = {"type": "input_file", "filename": "march.pdf", "mime_type": "application/pdf", "data": "JVBERi0="}
    assert reader.messages("march.pdf", part) == [
        {"role": "user", "content": [{"type": "text", "text": "The document «march.pdf»."}, part]}
    ]


@pytest.mark.parametrize(
    ("code", "failure"),
    [
        ("assistant.quota_exceeded", "quota"),
        ("assistant.provider_rejected", "unreadable"),
        ("payload_too_large", "too_large"),
        ("assistant.tool_choice_unsupported", "unavailable"),
        ("assistant.unreachable", "unavailable"),
    ],
)
def test_each_refusal_is_a_reason_the_person_reads(code, failure):
    assert reader.failure_of(code) == failure
