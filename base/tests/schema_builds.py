"""The JSON schemas pydantic builds while a test runs, by model: building one is what makes reading every operation's
schemas slow, so a read that should reuse them builds none."""

import pytest
from pydantic import BaseModel


@pytest.fixture
def schemas_built(monkeypatch) -> list[type[BaseModel]]:
    """The models whose JSON schema is built from now on, one entry per build."""
    built: list[type[BaseModel]] = []
    build = BaseModel.model_json_schema.__func__

    def counted(cls, *args, **kwargs):
        built.append(cls)
        return build(cls, *args, **kwargs)

    monkeypatch.setattr(BaseModel, "model_json_schema", classmethod(counted))
    return built
