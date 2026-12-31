"""An app is named by its label, never empty nor longer than one."""

import pydantic
import pytest

from apps.agent.schemas import AssignmentRefIn


@pytest.mark.parametrize("app", ["", "x" * 65])
def test_an_app_is_a_label(app):
    with pytest.raises(pydantic.ValidationError):
        AssignmentRefIn(app=app)
