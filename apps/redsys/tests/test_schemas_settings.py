"""What the settings take and give: the key only goes in, as a secret, and no refusal repeats what was sent."""

import pydantic
import pytest

from apps.redsys.schemas.settings import KeyIn, NoIn, SettingsIn, SettingsOut

from .conftest import SECRET


def test_the_key_is_declared_secret_and_never_comes_out():
    prop = KeyIn.model_json_schema()["properties"]["key"]
    assert (prop["format"], prop["writeOnly"], prop["maxLength"]) == ("password", True, 256)
    assert "key" not in SettingsOut.model_fields and "key_token" not in SettingsOut.model_fields


def test_the_key_is_kept_as_it_was_written_without_the_spaces_it_was_pasted_with():
    assert KeyIn.model_validate({"key": f" {SECRET}\n"}).key.get_secret_value() == SECRET


@pytest.mark.parametrize("schema", [NoIn, SettingsIn, KeyIn])
def test_what_is_refused_is_never_repeated(schema):
    with pytest.raises(pydantic.ValidationError) as refused:
        schema.model_validate({"key": [SECRET], "merchant_code": SECRET * 2, "environment": SECRET, "other": SECRET})
    assert refused.value.errors() and SECRET not in str(refused.value)


def test_a_save_sends_only_what_changes_and_the_environment_is_one_of_two():
    assert SettingsIn.model_validate({}).model_dump(exclude_none=True) == {}
    assert SettingsIn.model_validate({"environment": "live"}).environment == "live"
    with pytest.raises(pydantic.ValidationError):
        SettingsIn.model_validate({"environment": "production"})
