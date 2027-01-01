import pickle
from pathlib import Path

BASE_DIR = Path(__file__).parent
MODEL_PATH = BASE_DIR / "labellens_stock_model.pkl"

with open(MODEL_PATH, "rb") as file:
    model = pickle.load(file)

# Test product details:
# Quantity, Minimum Stock, Buy Price, Sell Price
test_product = [[5, 10, 30, 40]]

prediction = model.predict(test_product)[0]

if prediction == 1:
    print("Prediction: Low Stock - Restock needed.")
else:
    print("Prediction: Normal Stock.")

print("\nModel testing completed successfully.")