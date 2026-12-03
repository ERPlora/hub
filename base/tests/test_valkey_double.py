"""The stand-in for Valkey (``base.tests.valkey_double``) answers a pipeline as redis-py's client on Valkey does."""

import pytest
from redis.exceptions import ConnectionError as RedisConnectionError
from redis.exceptions import DataError, ResponseError

from base.tests.valkey_double import FakeValkey


def test_a_pipeline_without_a_transaction_runs_every_command_then_raises_the_first_error():
    valkey = FakeValkey()
    valkey.zadd("k", {"a": 1})
    pipe = valkey.pipeline(transaction=False)
    pipe.zrem("k")  # the server refuses it: no member
    pipe.zrem("k", "a")

    with pytest.raises(ResponseError):
        pipe.execute()

    assert valkey.zrange("k", 0, -1) == []


def test_a_pipeline_whose_valkey_does_not_answer_runs_nothing():
    valkey = FakeValkey()
    pipe = valkey.pipeline(transaction=False)
    pipe.zadd("k", {"a": 1})
    valkey.down = True

    with pytest.raises(RedisConnectionError):
        pipe.execute()

    valkey.down = False
    assert valkey.zrange("k", 0, -1) == []


def test_a_command_the_client_refuses_fails_when_it_is_queued():
    pipe = FakeValkey().pipeline(transaction=False)

    with pytest.raises(DataError):
        pipe.zadd("k", {})
    with pytest.raises(DataError):
        pipe.zadd("k", {"a": 1}, nx=True, lt=True)
