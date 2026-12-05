import os
import subprocess
import sys
import tempfile

import pytest

from runner import sandbox

# As in the block's process: figures are drawn off screen.
os.environ["MPLBACKEND"] = "Agg"


@pytest.fixture(scope="session", autouse=True)
def font_cache(tmp_path_factory):
    """matplotlib's font list, built once as the image builds it, for every block's folder to start with."""
    folder = tmp_path_factory.mktemp("matplotlib")
    subprocess.run([sys.executable, "-c", "import matplotlib.font_manager"],
                   env={**os.environ, "MPLCONFIGDIR": str(folder)}, check=True, capture_output=True)
    with pytest.MonkeyPatch.context() as patch:
        patch.setattr(sandbox, "FONT_CACHE", folder)
        yield folder


@pytest.fixture(autouse=True)
def work_root(tmp_path, monkeypatch):
    """The temporary directory blocks run in, the function's /tmp: a test's own, so it sees what is left behind."""
    root = tmp_path / "tmp"
    root.mkdir()
    monkeypatch.setattr(tempfile, "tempdir", str(root))
    return root
