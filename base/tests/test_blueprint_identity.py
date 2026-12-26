"""How loading a business's file tells whether a row of it is already in the business, and which row of the business
another row of the file names (BASE-F31): by its name, as its screen and the person call it; what tells two namesakes
apart (a service's category, a menu's price) only picks between them, so a field changed since the file was made never
makes a row new, of two namesakes the one missing comes back, and a voucher of one of them stays on that one."""

from base.blueprint.calls import already_there, identity, pointed, which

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


KNOWN = [("women", CUT_WOMEN), ("men", CUT_MEN), ("colour", identity("Colour", ""))]


def test_a_reference_names_the_row_that_is_it_exactly_among_its_namesakes():
    assert which(KNOWN, identity("cut", "MEN")) == "men"
    assert which(KNOWN, CUT_WOMEN) == "women"


def test_a_reference_names_the_only_row_with_its_name_whatever_else_it_says():
    assert which(KNOWN, identity("Colour", "Women")) == "colour"


def test_a_reference_to_namesakes_none_of_which_it_is_exactly_names_none():
    assert which(KNOWN, identity("Cut", "Unisex")) is None
    assert which(KNOWN, identity("Cut")) is None
    assert which(KNOWN, identity("Massage")) is None
    assert which(KNOWN, ()) is None


def test_a_row_names_by_its_id_the_row_a_reference_tells_and_by_its_name_the_one_it_does_not():
    assert pointed({"service": "Cut", "sessions": 5}, "service", KNOWN, "Men") == {"sessions": 5, "service_id": "men"}
    assert pointed({"service": "Cut", "sessions": 5}, "service", KNOWN, "") == {"service": "Cut", "sessions": 5}
    assert pointed({"product": "BEE", "price": 150}, "service", KNOWN) == {"product": "BEE", "price": 150}


def test_a_reference_two_rows_are_exactly_names_none_rather_than_the_first_of_them():
    twins = [("first", CUT_MEN), ("second", CUT_MEN), ("women", CUT_WOMEN)]

    assert which(twins, CUT_MEN) is None
    assert which(twins, CUT_WOMEN) == "women"
    assert pointed({"service": "Cut"}, "service", twins, "Men") == {"service": "Cut"}
