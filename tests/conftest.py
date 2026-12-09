"""Pin temporary HERMES_HOME and DB path before any plugin module is imported."""

from __future__ import annotations

import importlib
import os
import sys
import tempfile
import types
from pathlib import Path

_TMP_ROOT = Path(tempfile.mkdtemp(prefix="pf-pytest-"))
os.environ.setdefault("HERMES_HOME", str(_TMP_ROOT / "hermes_home"))
os.environ["PROOF_FINDER_DB_PATH"] = str(_TMP_ROOT / "test.db")

_PLUGIN_ROOT = Path(__file__).resolve().parent.parent
_PKG = "proof_finder_testpkg"
if _PKG not in sys.modules:
    pkg = types.ModuleType(_PKG)
    pkg.__path__ = [str(_PLUGIN_ROOT)]
    pkg.__package__ = _PKG
    sys.modules[_PKG] = pkg

import pytest  # noqa: E402


@pytest.fixture()
def pf_db(tmp_path, monkeypatch):
    db_file = tmp_path / "ledger.db"
    monkeypatch.setenv("PROOF_FINDER_DB_PATH", str(db_file))
    store = importlib.import_module(f"{_PKG}.store")
    store.reset_schema_cache()
    return db_file


@pytest.fixture()
def pf_pkg():
    return _PKG
