import os
from datetime import date
from pathlib import Path

from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parents[2]
load_dotenv(ROOT / ".env")
DB_PATH = Path(os.getenv("CRM_DB_PATH", str(ROOT / "data" / "crm.sqlite3")))
MODEL = os.getenv("OPENAI_MODEL", "gpt-4.1-mini")


def demo_date() -> date:
    return date.fromisoformat(os.getenv("DEMO_DATE") or date.today().isoformat())


def mode() -> str:
    setting = os.getenv("LLM_MODE", "auto")
    if setting not in {"auto", "openai", "offline"}:
        raise ValueError("LLM_MODE must be auto, openai, or offline")
    return ("openai" if os.getenv("OPENAI_API_KEY") else "offline") if setting == "auto" else setting
