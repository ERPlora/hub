"""What the expense settings take: the emails the listing goes to and the address it leaves from, each a valid email
without blanks around it, the address it leaves from also empty, which means ERPlora's."""

import pytest
from pydantic import ValidationError

from apps.expense.schemas.settings import SettingsPatchIn

INVALID = "Enter a valid email address."


def test_the_emails_written_are_kept_without_blanks_around_them():
    patch = SettingsPatchIn(send_to=[" ana@gestoria.example "], send_from=" citas@salon.example ")

    assert (patch.send_to, patch.send_from) == (["ana@gestoria.example"], "citas@salon.example")


def test_an_empty_address_to_leave_from_means_erplora_s():
    assert SettingsPatchIn(send_from="").send_from == ""


@pytest.mark.parametrize("field", [{"send_from": "citas"}, {"send_to": ["ana@gestoria.example", "luis"]}])
def test_what_is_not_an_email_is_refused_with_django_s_words(field):
    with pytest.raises(ValidationError) as refused:
        SettingsPatchIn(**field)

    assert [error["msg"] for error in refused.value.errors()] == [f"Value error, {INVALID}"]
