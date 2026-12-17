"""The memory a Hub process keeps after serving requests at once.

Django's ASGI handler runs each request in a thread of its own, and glibc gives every thread that allocates at the same
time as another an arena of its own (up to eight per core) that keeps what the thread frees instead of handing it back:
a process that serves photo uploads at once ends up holding a copy of their buffers per arena. The image caps the
arenas (``MALLOC_ARENA_MAX`` in the Dockerfile's last stage) so that threads share them and reuse what was freed.

Measured in a new interpreter started with the environment the image declares: glibc reads the cap when a process
starts.
"""

import os
import platform
import re
import shlex
import subprocess
import sys
from pathlib import Path

import pytest

REPO = Path(__file__).resolve().parent.parent
DOCKERFILE = REPO / "Dockerfile"
#: Requests served at once, each in a new thread, as a screen's uploads or several devices reach the Hub.
AT_ONCE = 6
#: Rounds of :data:`AT_ONCE` requests.
ROUNDS = 20

#: A photo upload as the Hub serves one: its body in base64 decoded, the picture read whole by Pillow, a smaller copy
#: made. It prints the free memory glibc keeps after one request alone and after every round of requests at once.
REQUESTS = r"""
import base64, ctypes, io, random, sys, threading
from PIL import Image


class MallInfo2(ctypes.Structure):
    _fields_ = [(name, ctypes.c_size_t) for name in (
        "arena", "ordblks", "smblks", "hblks", "hblkhd", "usmblks", "fsmblks", "uordblks", "fordblks", "keepcost")]


libc = ctypes.CDLL(None)
libc.mallinfo2.restype = MallInfo2
width, height = 2000, 1500
photo = Image.frombytes("RGB", (width, height), random.Random(0).randbytes(width * height * 3))
buffer = io.BytesIO()
photo.save(buffer, "JPEG", quality=70)
body = base64.b64encode(buffer.getvalue())


def request():
    raw = base64.b64decode(bytes(body))
    with Image.open(io.BytesIO(raw)) as picture:
        picture.load()
        picture.thumbnail((512, 512))


def served(at_once):
    threads = [threading.Thread(target=request) for _ in range(at_once)]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join()
    return libc.mallinfo2().fordblks


print(served(1))
for _ in range(int(sys.argv[2])):
    print(served(int(sys.argv[1])))
"""


def image_environment() -> dict[str, str]:
    """The variables the Dockerfile's last stage sets with ``ENV``: what every process of the image starts with."""
    text = re.sub(r"\\\n", " ", DOCKERFILE.read_text())
    last_stage = re.split(r"^FROM\s", text, flags=re.MULTILINE)[-1]
    found: dict[str, str] = {}
    for line in last_stage.splitlines():
        if line.startswith("ENV "):
            found |= dict(pair.split("=", 1) for pair in shlex.split(line[len("ENV ") :]))
    return found


def kept_after_requests(environment: dict[str, str]) -> list[int]:
    """The free bytes glibc keeps after one request alone, then after each round, in a process with ``environment``."""
    clean = {key: value for key, value in os.environ.items() if not key.startswith("MALLOC_")}
    malloc = {key: value for key, value in environment.items() if key.startswith("MALLOC_")}
    finished = subprocess.run(
        [sys.executable, "-c", REQUESTS, str(AT_ONCE), str(ROUNDS)],
        env=clean | malloc,
        capture_output=True,
        text=True,
        timeout=120,
        check=True,
    )
    return [int(line) for line in finished.stdout.split()]


def leaves_freed_memory_behind(one_request: int, rounds: list[int]) -> bool:
    """Whether the process held more than two requests' worth of freed memory after every round.

    Once a large block is freed, glibc keeps up to twice its size at the top of an arena instead of handing it back, so
    an arena may end a round still holding a few requests' worth, depending on how the threads interleaved, and the next
    round reuses it. What arenas keep for good stays after every round: the least any round kept. With the image's two
    arenas that stays under one request's worth; with five arenas for six threads it is five, and with one per thread,
    ten.
    """
    return min(rounds) > 2 * one_request


needs_glibc = pytest.mark.skipif(
    platform.system() != "Linux" or platform.libc_ver()[0] != "glibc", reason="the image runs on glibc's malloc"
)


@needs_glibc
def test_requests_at_once_do_not_each_leave_their_freed_memory_behind():
    one_request, *rounds = kept_after_requests(image_environment())
    assert not leaves_freed_memory_behind(one_request, rounds), (one_request, rounds)


def test_a_round_that_ends_holding_more_than_the_others_is_not_memory_left_behind():
    # Measured with the image's cap on a CI runner: one round ended holding 67.5 MB, the ones before it 5 MB.
    rounds = [4962000, 4961872, 18626512, 4962000, 4961872, 67540944]
    assert not leaves_freed_memory_behind(10524064, rounds)


def test_every_round_holding_a_copy_per_request_is_memory_left_behind():
    # Measured without the cap: every thread's arena keeps what it freed, the same after every round.
    rounds = [111479632, 111478624, 111478624, 111477680, 111477680, 111477680]
    assert leaves_freed_memory_behind(10982752, rounds)


def test_five_arenas_for_six_requests_at_once_is_memory_left_behind():
    # Measured with MALLOC_ARENA_MAX=5: five of the six threads keep what they freed, round after round.
    rounds = [72294368, 54727008, 72294624, 54726880, 54726880, 72294624]
    assert leaves_freed_memory_behind(10848960, rounds)


def test_the_image_environment_is_read_from_the_last_stage():
    environment = image_environment()
    assert environment["DJANGO_SETTINGS_MODULE"] == "config.settings"
    assert "COREPACK_ENABLE_DOWNLOAD_PROMPT" not in environment
