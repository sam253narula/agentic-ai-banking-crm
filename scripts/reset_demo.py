"""Archive local demo data and seed a clean workspace. Stop the server first."""

import sys
from datetime import datetime
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from backend.app import config, db  # noqa: E402

if config.DB_PATH.exists():
    archive = config.DB_PATH.parent / "archive"
    archive.mkdir(exist_ok=True)
    target = archive / f"crm-{datetime.now().strftime('%Y%m%d-%H%M%S-%f')}.sqlite3"
    config.DB_PATH.rename(target)
    print(f"Previous demo database archived: {target}")
db.init_db()
print("Fresh synthetic dataset ready. Restart the server and choose New campaign.")
