import pytest
from fastapi.testclient import TestClient

from backend.app import config, db
from backend.app.main import app


@pytest.fixture
def seeded(tmp_path, monkeypatch):
    monkeypatch.setattr(config, "DB_PATH", tmp_path / "test.sqlite3")
    monkeypatch.setenv("DEMO_DATE", "2026-12-07")
    monkeypatch.setenv("LLM_MODE", "offline")
    db.init_db()
    return db


@pytest.fixture
def client(seeded):
    with TestClient(app) as c:
        yield c
