"""Local persistence and reproducible synthetic banking data."""

import json
import random
import sqlite3
from contextlib import contextmanager
from datetime import timedelta

from . import config


@contextmanager
def connect():
    config.DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(config.DB_PATH, timeout=15)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys=ON")
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def init_db():
    with connect() as conn:
        conn.executescript("""
        CREATE TABLE IF NOT EXISTS metadata (key TEXT PRIMARY KEY, value TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS customers (
          id TEXT PRIMARY KEY, name TEXT NOT NULL, city TEXT NOT NULL,
          balance REAL NOT NULL, tenure_months INTEGER NOT NULL,
          existing_loan INTEGER NOT NULL, overdue INTEGER NOT NULL,
          consent INTEGER NOT NULL, engagement INTEGER NOT NULL, language TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS transactions (
          id INTEGER PRIMARY KEY, customer_id TEXT REFERENCES customers(id),
          date TEXT NOT NULL, amount REAL NOT NULL, category TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS tx_customer_date ON transactions(customer_id,date);
        CREATE TABLE IF NOT EXISTS products (
          id TEXT PRIMARY KEY, name TEXT NOT NULL, min_income REAL NOT NULL,
          min_tenure INTEGER NOT NULL, max_amount REAL NOT NULL, annual_rate REAL NOT NULL
        );
        CREATE TABLE IF NOT EXISTS sessions (
          id TEXT PRIMARY KEY, state TEXT NOT NULL, updated_at TEXT DEFAULT CURRENT_TIMESTAMP
        );
        """)
        if conn.execute("SELECT count(*) FROM customers").fetchone()[0]:
            return
        rng = random.Random(42)
        today = config.demo_date()
        conn.execute("INSERT INTO metadata VALUES (?,?)", ("seed_date", today.isoformat()))
        conn.executemany(
            "INSERT INTO products VALUES (?,?,?,?,?,?)",
            [
                ("flex", "Flex Personal Loan", 30000, 6, 500000, 12.5),
                ("privilege", "Privilege Personal Loan", 90000, 24, 1500000, 10.9),
            ],
        )
        first = [
            "Aarav",
            "Ananya",
            "Vihaan",
            "Diya",
            "Arjun",
            "Isha",
            "Kabir",
            "Meera",
            "Rohan",
            "Kavya",
            "Aditya",
            "Nisha",
            "Dev",
            "Sana",
            "Vikram",
            "Tara",
            "Neel",
            "Priya",
            "Rahul",
            "Riya",
        ]
        last = ["Sharma", "Patel", "Rao", "Mehta", "Shah", "Nair", "Kapoor", "Singh", "Iyer", "Verma"]
        cities = ["Mumbai", "Bengaluru", "Delhi", "Pune", "Chennai"]
        rows = []
        for i in range(200):
            cid = f"C{i + 1:03d}"
            salary = rng.choice([22000, 35000, 55000, 85000, 120000, 180000])
            conn.execute(
                "INSERT INTO customers VALUES (?,?,?,?,?,?,?,?,?,?)",
                (
                    cid,
                    f"{first[i % 20]} {last[i // 20]}",
                    cities[i % 5],
                    round(salary * rng.uniform(0.4, 7), 2),
                    rng.randint(3, 120),
                    int(i % 7 == 0),
                    int(i % 19 == 0),
                    int(i % 9 != 0),
                    rng.randint(0, 10),
                    "English",
                ),
            )
            for month in range(7):
                year, m = today.year, today.month - month
                while m <= 0:
                    year, m = year - 1, m + 12
                start = today.replace(year=year, month=m, day=1)
                salary_day = start + timedelta(days=1)
                if salary_day <= today:
                    rows.append((cid, salary_day.isoformat(), salary * rng.uniform(0.95, 1.05), "salary"))
                for day in [4, 9, 14, 19, 24]:
                    when = start + timedelta(days=day)
                    if when <= today:
                        rows.append(
                            (cid, when.isoformat(), -round(salary * rng.uniform(0.025, 0.13), 2), "spend")
                        )
        conn.executemany("INSERT INTO transactions(customer_id,date,amount,category) VALUES (?,?,?,?)", rows)


def new_state(sid):
    return dict(
        id=sid,
        messages=[],
        filters=dict(
            city=None, min_income=0, limit=10, product="personal_loan", tone="professional", short=False
        ),
        customers=[],
        exclusions=[],
        drafts=[],
        events=[],
        summary="",
        window={},
    )


def get_session(sid):
    with connect() as conn:
        row = conn.execute("SELECT state FROM sessions WHERE id=?", (sid,)).fetchone()
        return json.loads(row["state"]) if row else None


def save_session(state):
    with connect() as conn:
        conn.execute(
            "INSERT INTO sessions(id,state) VALUES (?,?) ON CONFLICT(id) DO UPDATE SET state=excluded.state, updated_at=CURRENT_TIMESTAMP",
            (state["id"], json.dumps(state)),
        )


def overview():
    with connect() as conn:
        return dict(
            customers=conn.execute("SELECT count(*) FROM customers").fetchone()[0],
            transactions=conn.execute("SELECT count(*) FROM transactions").fetchone()[0],
            products=[dict(x) for x in conn.execute("SELECT * FROM products")],
            seed_date=conn.execute("SELECT value FROM metadata WHERE key='seed_date'").fetchone()[0],
        )
