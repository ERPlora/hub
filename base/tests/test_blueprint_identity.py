"""How loading a business's file tells whether a row of it is already in the business (BASE-F31): by its name, as its
screen and the person call it; what tells two namesakes apart (a service's category, a menu's price) only picks between
them, so a field changed since the file was made never makes a row new, and of two namesakes the one missing comes
back."""

from base.blueprint.calls import already_there, identity

CUT_WOMEN, CUT_MEN = identity("Cut", "Women"), identity("Cut", "Men")


def test_an_identity_is_the_name_however_it_is_written_and_then_what_tells_namesakes_apart():
    assert identity(" Cut ", "WOMEN") == identity("cut", "women")
    assert CUT_WOMEN != CUT_MEN
    assert identity("Menu of the day", 1200) != identity("Menu of the day", 1400)


def test_a_row_without_a_name_has_no_identity():
    assert identity("  ", "Women") == ()
    assert identity(None) == ()


def test_a_row_whose_other_fields_changed_since_the_file_was_made_is_already_there_by_its_name():
    assert already_there([identity("Menu of the day", 1200)], [identity("Menu of the day", 1400)]) == [True]
    assert already_there([identity("Review", "")], [identity("Review", "Men")]) == [True]


def test_a_row_whose_name_the_business_does_not_have_is_new():
    assert already_there([identity("Menu of the day", 1200)], [identity("Lunch", 1200)]) == [False]


def test_of_two_namesakes_the_business_has_one_of_the_one_missing_is_new_wherever_it_is_in_the_file():
    assert already_there([CUT_WOMEN, CUT_MEN], [CUT_MEN]) == [False, True]
    assert already_there([CUT_MEN, CUT_WOMEN], [CUT_MEN]) == [True, False]


def test_of_two_namesakes_one_alike_and_one_changed_since_the_file_neither_is_new():
    assert already_there([CUT_WOMEN, CUT_MEN], [identity("Cut", "Unisex"), CUT_MEN]) == [True, True]


def test_each_row_of_the_business_stands_for_one_row_of_the_file():
    assert already_there([CUT_WOMEN, CUT_WOMEN], [CUT_WOMEN]) == [True, False]
    assert already_there([identity("Cut")] * 2, []) == [False, False]
    assert already_there([()], [()]) == [False]
