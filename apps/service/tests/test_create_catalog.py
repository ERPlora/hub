"""What the catalogue the assistant of the browser reads says of creating a service (SERVICE-F01): that a service with no
tax category, neither said nor in the settings, is refused, so the assistant settles it before the card instead of
after a refusal."""

import pytest

from base.operations_catalog import write_catalog
from base.operations_told import Catalog

CREATE = "service.service.create"
BULK = "service.service.bulk_create"
CREATE_TOLD = (
    "Create a service of the catalog at its price. What it does not say takes the settings (service.settings.get): its "
    "duration, buffer after, online booking and tax category. Every service needs a tax category: when neither the "
    "request nor the settings (default_tax_category_key) give one, it is refused. Then, before offering it, give it "
    "the tax category the business's other services share (tax_category_key of service.service.list), or ask which "
    "one when they have none or differ."
)
TAX_TOLD = (
    "Key of the tax category (Taxes app) the service is charged with; without it, the settings' default tax category. "
    "With neither, the service is refused: give it the one the other services share, or ask for it."
)


@pytest.fixture(scope="module")
def told(tmp_path_factory) -> dict:
    folder = tmp_path_factory.mktemp("catalogue") / "operations"
    write_catalog(folder)
    return Catalog(folder).describe("service", [CREATE, BULK])["operations"]


def test_creating_a_service_says_one_without_a_tax_category_is_refused_and_how_to_settle_it_first(told):
    # The description keeps the lines its docstring wraps into.
    assert " ".join(told[CREATE]["description"].split()) == CREATE_TOLD


def test_the_tax_category_of_a_new_service_says_it_is_refused_without_one(told):
    assert told[CREATE]["input"]["properties"]["tax_category_key"]["description"] == TAX_TOLD


def test_each_service_of_a_bulk_create_says_the_same_of_its_tax_category(told):
    service = told[BULK]["input"]["$defs"]["ServiceIn"]
    assert service["properties"]["tax_category_key"]["description"] == TAX_TOLD
