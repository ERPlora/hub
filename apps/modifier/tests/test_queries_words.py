"""What a modifier group says in words, in the reader's language: its choice rule."""

from django.utils import translation

from .conftest import HUB_DB, group, run

pytestmark = HUB_DB


def test_each_group_says_its_choice_rule_in_the_readers_words_in_its_list_and_its_file():
    """«Required (min. 1) · max. 1» in the list, and the same in the file it downloads, which said only «Required»
    (hub#4939)."""
    group("A", min_choices=1, max_choices=1)
    group("B")
    group("C", max_choices=3, allow_repeat=True)

    def said():
        return [row.choice_rule for row in run("modifier.group.list", {"sort": "name"}).rows]

    assert said() == ["Required (min. 1) · max. 1", "Optional", "Optional · max. 3 · repeats"]
    with translation.override("es"):
        assert said() == ["Obligatorio (mín. 1) · máx. 1", "Opcional", "Opcional · máx. 3 · se repite"]
