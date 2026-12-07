"""What the menus' public page answers its visitor (COMBO-F17): the menu, its price, its photo and what can be picked,
and nothing of the team's (the kitchen name, the VAT category, how it is billed, a product's SKU or a choice's state)."""

from apps.combo.schemas.public import PublicChoiceOut, PublicComboOut, PublicCourseOut, PublicPageOut


def fields(schema) -> set[str]:
    return set(schema.model_fields)


def test_the_page_says_whose_it_is_and_its_menus():
    assert fields(PublicPageOut) == {"business_name", "logo_url", "menus"}


def test_a_menu_is_its_name_price_photo_and_courses_and_nothing_of_the_team():
    assert fields(PublicComboOut) == {"id", "name", "price", "image_url", "groups"}
    assert fields(PublicCourseOut) == {"id", "name", "options"}
    assert fields(PublicChoiceOut) == {"id", "product_name", "price_delta", "allergens"}


def test_its_amounts_are_money_in_the_business_s_currency():
    """The page writes them with the business's money, which its HTML carries: the schema marks them as money."""
    for schema, name in ((PublicComboOut, "price"), (PublicChoiceOut, "price_delta")):
        assert (schema.model_fields[name].json_schema_extra or {}).get("money") is True, name
