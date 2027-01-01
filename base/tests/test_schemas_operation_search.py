"""What ``base.operation.find`` takes: a few words, said in both languages of the manuals."""

import pytest
from pydantic import ValidationError

from base.schemas.operation_search import OperationFindIn

WORDS = {"english": "refund return money sale", "spanish": "devolver reembolsar dinero venta"}


def test_it_takes_the_words_in_both_languages():
    assert OperationFindIn(**WORDS).model_dump() == WORDS


@pytest.mark.parametrize("language", ["english", "spanish"])
def test_each_language_has_to_be_said_in_200_characters_at_most(language):
    others = {name: words for name, words in WORDS.items() if name != language}
    assert OperationFindIn(**others, **{language: "x" * 200})
    for refused in (others, {**others, language: ""}, {**others, language: "x" * 201}):
        with pytest.raises(ValidationError) as error:
            OperationFindIn(**refused)
        assert [problem["loc"] for problem in error.value.errors()] == [(language,)]
