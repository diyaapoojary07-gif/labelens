"""Import the LabelLens 599-row CSV into the existing SQLite products table.

Place this file and labellens_inventory.csv beside app.py/database.py, then run:
    py import_inventory.py
This does not edit database.py or app.py and does not delete unrelated rows.
"""
import csv
import sqlite3
from datetime import date, datetime
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
CSV_PATH = BASE_DIR / "labellens_inventory.csv"
DB_PATH = BASE_DIR / "labellens.db"
REQUIRED = ["id", "name", "category", "qty", "minStock", "buy", "sell", "expiry", "barcode", "supplier"]


def parse_expiry(value):
    value = (value or "").strip()
    for fmt in ("%Y-%m-%d", "%d-%m-%Y", "%d/%m/%Y"):
        try:
            return datetime.strptime(value, fmt).date()
        except ValueError:
            pass
    raise ValueError(f"Unsupported expiry date: {value!r}")


def expiry_status(days_left):
    if days_left < 0:
        return "EXPIRED (Grey)"
    if days_left <= 7:
        return "URGENT (Red)"
    if days_left <= 30:
        return "EXPIRING SOON (Yellow)"
    return "SAFE (Green)"


def main():
    if not CSV_PATH.is_file():
        raise SystemExit(f"CSV not found: {CSV_PATH}\nPut labellens_inventory.csv beside this script.")

    with CSV_PATH.open("r", newline="", encoding="utf-8-sig") as f:
        reader = csv.DictReader(f)
        if reader.fieldnames != REQUIRED:
            raise SystemExit(
                "CSV columns do not match the expected original dataset.\n"
                f"Expected: {REQUIRED}\nFound: {reader.fieldnames}"
            )
        source_rows = list(reader)

    if len(source_rows) != 599:
        raise SystemExit(f"Expected 599 product rows, found {len(source_rows)}. Nothing imported.")

    today = date.today()
    prepared = []
    seen_ids = set()
    for row in source_rows:
        product_id = int(row["id"])
        if product_id in seen_ids:
            raise SystemExit(f"Duplicate product id {product_id}. Nothing imported.")
        seen_ids.add(product_id)
        expiry = parse_expiry(row["expiry"])
        days_left = (expiry - today).days
        # Preserve fields that do not have dedicated columns in her schema.
        raw_label = (
            f"Barcode: {row['barcode']} | Supplier: {row['supplier']} | "
            f"Buy: {row['buy']} | Sell: {row['sell']} | Minimum stock: {row['minStock']}"
        )
        prepared.append((
            product_id, row["name"].strip(), row["category"].strip() or "General",
            raw_label, expiry.isoformat(), days_left, expiry_status(days_left),
            int(row["qty"]), 0,
        ))

    # The existing database.py uses this exact SQLite database path.
    conn = sqlite3.connect(DB_PATH)
    try:
        conn.execute("PRAGMA foreign_keys = ON")
        conn.execute("""CREATE TABLE IF NOT EXISTS products (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            category TEXT DEFAULT 'General',
            raw_label TEXT,
            expiry_date TEXT,
            days_left INTEGER,
            status TEXT,
            stock_qty INTEGER DEFAULT 1,
            reorder_requested INTEGER DEFAULT 0,
            created_at TEXT DEFAULT (datetime('now', 'localtime'))
        )""")
        conn.executemany("""INSERT INTO products
            (id, name, category, raw_label, expiry_date, days_left, status, stock_qty, reorder_requested)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
                name=excluded.name,
                category=excluded.category,
                raw_label=excluded.raw_label,
                expiry_date=excluded.expiry_date,
                days_left=excluded.days_left,
                status=excluded.status,
                stock_qty=excluded.stock_qty,
                reorder_requested=0
        """, prepared)
        conn.commit()
        total = conn.execute("SELECT COUNT(*) FROM products").fetchone()[0]
        imported = conn.execute("SELECT COUNT(*) FROM products WHERE id BETWEEN 1 AND 599").fetchone()[0]
        print(f"Imported/updated: {len(prepared)} CSV products")
        print(f"IDs 1-599 now present: {imported}")
        print(f"Total rows in database (including any unrelated existing rows): {total}")
        if imported != 599:
            raise SystemExit("Import check failed: not all 599 IDs are present.")
    finally:
        conn.close()


if __name__ == "__main__":
    main()
