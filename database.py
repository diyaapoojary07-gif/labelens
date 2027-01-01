import sqlite3
from pathlib import Path

DB_PATH = Path(__file__).parent / "labellens.db"


def get_connection():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row  # lets us access columns by name
    return conn


def init_db():
    conn = get_connection()
    cursor = conn.cursor()

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS products (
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
        )
    """)

    # Seed sample data only if the table is empty
    cursor.execute("SELECT COUNT(*) FROM products")
    if cursor.fetchone()[0] == 0:
        sample_products = [
            ("Amul Taaza Milk", "Dairy", "Amul Milk USE BY 05-01-2027", "2027-01-05", 15, "EXPIRING SOON", 12, 0),
            ("Britannia Cake", "Bakery", "Britannia Cake EXP: 22/12/2026 MRP Rs 20", "2026-12-22", 1, "URGENT", 5, 0),
            ("Parle-G Family Pack", "Snacks", "Biscuit Pack BB 02/27", "2027-02-28", 69, "SAFE", 24, 0),
            ("Everest Masala", "Spices", "Masala PKD 10/2026 Best Before 6 Months", "2027-04-30", 130, "SAFE", 15, 0),
            ("Brown Bread Loaf", "Bakery", "Bread Loaf EXP: 10/12/2026", "2026-12-10", -11, "EXPIRED", 3, 1),
        ]
        cursor.executemany("""
            INSERT INTO products (name, category, raw_label, expiry_date, days_left, status, stock_qty, reorder_requested)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """, sample_products)

    conn.commit()
    conn.close()


def get_all_products():
    conn = get_connection()
    rows = conn.execute("SELECT * FROM products ORDER BY days_left ASC").fetchall()
    conn.close()
    return [dict(row) for row in rows]


def add_product(name, category, raw_label, expiry_date, days_left, status, stock_qty=1):
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("""
        INSERT INTO products (name, category, raw_label, expiry_date, days_left, status, stock_qty)
        VALUES (?, ?, ?, ?, ?, ?, ?)
    """, (name, category, raw_label, expiry_date, days_left, status, stock_qty))
    new_id = cursor.lastrowid
    conn.commit()
    conn.close()
    return new_id


def request_reorder(product_id):
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("UPDATE products SET reorder_requested = 1 WHERE id = ?", (product_id,))
    updated = cursor.rowcount > 0
    conn.commit()
    conn.close()
    return updated


def delete_product(product_id):
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("DELETE FROM products WHERE id = ?", (product_id,))
    deleted = cursor.rowcount > 0
    conn.commit()
    conn.close()
    return deleted


if __name__ == "__main__":
    init_db()
    print(f"Database ready at: {DB_PATH}")
    print("\nCurrent products in database:")
    for p in get_all_products():
        print(f"  [{p['id']}] {p['name']} | Expiry: {p['expiry_date']} | Days: {p['days_left']} | {p['status']}")