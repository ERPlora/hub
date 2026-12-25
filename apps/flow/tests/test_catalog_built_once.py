"""Automations reads the catalog every time it opens (FLOW-F02, FLOW-F05), and on the Free plan the business has one
transaction at a time. What each action asks for and leaves comes from its operation's schemas, the same for every
business and language: built on each read, they held that transaction for seconds and every other read of the business
answered 503 ``base.hub_busy``."""

from base.tests.schema_builds import schemas_built

from .conftest import HUB_DB, ctx_for, run

pytestmark = HUB_DB

__all__ = ["schemas_built"]


def test_reading_the_catalog_again_builds_no_schema_again(schemas_built):
    run("flow.catalog.read")
    schemas_built.clear()
    run("flow.catalog.read", ctx=ctx_for(language="es"))
    assert schemas_built == []
