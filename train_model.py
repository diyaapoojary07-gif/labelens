import sqlite3
import re
import pickle
from pathlib import Path

from sklearn.model_selection import train_test_split
from sklearn.tree import DecisionTreeClassifier
from sklearn.metrics import classification_report, accuracy_score

BASE_DIR = Path(__file__).parent
DB_PATH = BASE_DIR / "labellens.db"
MODEL_PATH = BASE_DIR / "labellens_stock_model.pkl"

conn = sqlite3.connect(DB_PATH)

rows = conn.execute("""
    SELECT stock_qty, raw_label
    FROM products
""").fetchall()

conn.close()

data = []

for qty, raw_label in rows:
    raw_label = raw_label or ""

    min_stock = re.search(r"Minimum stock:\s*(\d+)", raw_label)
    buy = re.search(r"Buy:\s*(\d+)", raw_label)
    sell = re.search(r"Sell:\s*(\d+)", raw_label)

    if min_stock and buy and sell:
        data.append([
            qty,
            int(min_stock.group(1)),
            int(buy.group(1)),
            int(sell.group(1)),
            1 if qty <= 10 else 0
        ])

if not data:
    raise ValueError("No usable product records found.")

X = [row[:4] for row in data]
y = [row[4] for row in data]

print("Database records loaded:", len(rows))
print("Usable training records:", len(data))

X_train, X_test, y_train, y_test = train_test_split(
    X, y,
    test_size=0.2,
    random_state=42,
    stratify=y
)

model = DecisionTreeClassifier(random_state=42)
model.fit(X_train, y_train)

predictions = model.predict(X_test)

print("\nAccuracy:", accuracy_score(y_test, predictions))
print("\nClassification Report:")
print(classification_report(y_test, predictions,
                            target_names=["Normal Stock", "Low Stock"]))

with open(MODEL_PATH, "wb") as file:
    pickle.dump(model, file)

print("\nModel saved successfully:", MODEL_PATH)