"""The files the person attaches in the assistant's chat that a tool takes whole (a copy of a business,
``.blueprint.zip``): the model hears only their names, and the Hub gives the tool the file the person attached."""

import json

from live.operations import get

from base.ai import attachments
from base.schemas.assistant import AN_ATTACHED_FILE
from base.tenancy.tests.business import in_business_a

__all__ = ["in_business_a"]

ZIP = "UEsDBBQAAAAIAA=="
PDF = "JVBERi0xLjcK"
COPY = {"type": "input_file", "filename": "bar-pepe.blueprint.zip", "mime_type": "application/zip", "data": ZIP}
MENU = {"type": "input_file", "filename": "carta.pdf", "mime_type": "application/pdf", "data": PDF}
IMPORT = get("base.blueprint.import")


def said(*parts):
    return {"role": "user", "content": [{"type": "text", "text": "cárgame esta copia"}, *parts]}


def test_the_model_hears_the_name_of_a_file_for_a_tool_never_its_bytes():
    messages = [said(COPY, MENU)]

    sent = attachments.for_gateway(messages)

    text, copy, named, menu = sent[0]["content"]
    assert text == {"type": "text", "text": "cárgame esta copia"}
    assert copy["type"] == "text"
    assert "«bar-pepe.blueprint.zip»" in copy["text"]
    assert ZIP not in json.dumps(sent)
    # What erplora.com reads still goes to it whole, after its name (erplora.com does not give the model the name),
    # and the conversation the person keeps is not touched.
    assert named["type"] == "text"
    assert "«carta.pdf»" in named["text"]
    assert menu == MENU
    assert messages == [said(COPY, MENU)]


def test_a_message_of_words_alone_goes_as_it_is():
    words = [{"role": "user", "content": "hola"}, {"role": "assistant", "content": "¿Qué necesitas?"}]

    assert attachments.for_gateway(words) == words


def test_the_copy_of_a_business_is_taken_as_an_attached_file():
    assert IMPORT.input.model_fields["file_base64"].json_schema_extra == AN_ATTACHED_FILE
    assert get("base.blueprint.inspect").input.model_fields["file_base64"].json_schema_extra == AN_ATTACHED_FILE


