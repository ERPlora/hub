"""A file that comes in base64 in the body of a request, as the Chat and the email inbox take the files of a message: it
is taken as it came when it decodes, the field says the file could not be read when it does not, and what it weighs is
known without decoding it."""

import base64
from pathlib import Path

import pytest
from django.apps import apps
from django.utils import translation
from ninja import Schema
from pydantic import ValidationError

from base.schemas import base64_files
from base.schemas.base64_files import Base64Data, size_of
from base.tests.po import catalogue_key, module_texts, po_entries

BASE_PO = Path(apps.get_app_config("base").path) / "locale" / "es" / "LC_MESSAGES" / "django.po"


class Upload(Schema):
    data: Base64Data


def test_a_file_in_base64_is_taken_as_it_came():
    data = base64.b64encode(b"%PDF-1.7").decode()
    assert Upload(data=data).data == data


@pytest.mark.parametrize("data", ["no es base64!", "abc"])
def test_what_does_not_decode_says_the_file_could_not_be_read(data):
    with pytest.raises(ValidationError) as refused:
        Upload(data=data)
    [error] = refused.value.errors()
    assert (error["loc"], str(error["ctx"]["error"])) == (("data",), "This file could not be read.")


@pytest.mark.parametrize("raw", [b"", b"a", b"ab", b"abc", b"abcd" * 1000])
def test_what_it_weighs_is_known_without_decoding_it(raw):
    assert size_of(base64.b64encode(raw).decode()) == len(raw)


def test_its_message_has_its_spanish_in_the_platforms_catalogue():
    with translation.override("en"):
        [key] = {catalogue_key(text) for text in module_texts(base64_files)}
    assert po_entries(BASE_PO).get(key) == ("No se ha podido leer este archivo.", False)
