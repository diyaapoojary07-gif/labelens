from pathlib import Path
import joblib
import pandas as pd
from flask import Flask, jsonify, request
from flask_cors import CORS
from database import init_db, get_all_products, add_product, request_reorder, delete_product
from expiry_parser import extract_expiry

app = Flask(__name__)
CORS(app)
init_db()
MODEL_PATH = Path(__file__).resolve().parent / "labellens_stock_model.pkl"
stock_model = joblib.load(MODEL_PATH) if MODEL_PATH.exists() else None


@app.get("/api/health")
def health():
    return jsonify({"status": "ok"})


@app.get("/api/products")
def list_products():
    return jsonify({"products": get_all_products()})


@app.post("/api/parse-label")
def parse_label():
    data = request.get_json(silent=True) or {}
    raw_label = (data.get("raw_label") or "").strip()
    if not raw_label:
        return jsonify({"error": "raw_label is required"}), 400
    parsed = extract_expiry(raw_label)
    return jsonify({"raw_label": raw_label, "parsed": parsed})


@app.post("/api/products")
def create_product():
    data = request.get_json(silent=True) or {}
    name = (data.get("name") or "").strip()
    category = (data.get("category") or "General").strip()
    raw_label = (data.get("raw_label") or "").strip()
    stock_qty = int(data.get("stock_qty") or 1)

    if not name or not raw_label:
        return jsonify({"error": "name and raw_label are required"}), 400

    parsed = extract_expiry(raw_label)
    expiry_date = parsed.get("expiry_date") if isinstance(parsed, dict) else None
    days_left = parsed.get("days_left") if isinstance(parsed, dict) else None
    status = parsed.get("status") if isinstance(parsed, dict) else "UNKNOWN"

    new_id = add_product(name, category, raw_label, expiry_date, days_left, status, stock_qty)
    return jsonify({"id": new_id, "parsed": parsed}), 201


@app.post("/api/reorder/<int:product_id>")
def reorder(product_id):
    if not request_reorder(product_id):
        return jsonify({"error": "Product not found"}), 404
    return jsonify({"id": product_id, "reorder_requested": 1})


@app.delete("/api/products/<int:product_id>")
def remove_product(product_id):
    if not delete_product(product_id):
        return jsonify({"error": "Product not found"}), 404
    return jsonify({"deleted": product_id})

@app.post("/api/predict-stock")
def predict_stock():
    if stock_model is None:
        return jsonify({"error": "Model file not found"}), 500
    data = request.get_json(force=True) or {}
    row = {
        "qty": float(data.get("qty", data.get("stock_qty", 0))),
        "minStock": float(data.get("minStock", data.get("min_stock", 0))),
        "buy": float(data.get("buy", data.get("buy_price", 0))),
        "sell": float(data.get("sell", data.get("sell_price", 0))),
    }
    if hasattr(stock_model, "feature_names_in_"):
        features = pd.DataFrame(
            [[row.get(col, 0) for col in stock_model.feature_names_in_]],
            columns=stock_model.feature_names_in_,
        )
    else:
        features = [[
            row["qty"],
            row["minStock"],
            row["buy"],
            row["sell"]
        ]]
    pred = stock_model.predict(features)[0]
    return jsonify({"prediction": str(pred)})
    
if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=True)