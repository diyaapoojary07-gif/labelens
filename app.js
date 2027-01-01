const TODAY = new Date("2026-12-16");
const API_BASE = "http://127.0.0.1:5000/api";
async function getStockRisk(product) {
  const res = await fetch(`${API_BASE}/predict-stock`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      qty: Number(product.qty ?? product.stock_qty ?? 0),
      minStock: Number(product.minStock ?? product.min_stock ?? 0),
      buy: Number(product.buy ?? product.buy_price ?? 0),
      sell: Number(product.sell ?? product.sell_price ?? 0),
    }),
  });

  if (!res.ok) {
    throw new Error(`Predict failed: ${res.status}`);
  }

  const data = await res.json();
  return String(data.prediction);
}

function formatRiskLabel(prediction) {
  if (prediction === "1") {
    return { text: "Reorder needed", className: "risk-high" };
  }
  return { text: "Stock OK", className: "risk-ok" };
}
async function loadProductsFromBackend() {
  try {
    const res = await fetch(`${API_BASE}/products`);
    if (!res.ok) throw new Error("API error");
    const data = await res.json();
    if (Array.isArray(data.products) && data.products.length > 0) {
      products = data.products.map((p, idx) => {
  const qty = Number(p.stock_qty ?? p.qty ?? 0);
  const expiry = p.expiry_date ?? p.expiry ?? p.raw_label ?? "—";
  const parsedDays = Number(p.days_left ?? p.daysLeft);
  const daysLeft = Number.isFinite(parsedDays) ? parsedDays : null;

  return {
    id: p.id ?? idx + 1,
    name: p.name,
    category: p.category || "General",
    qty,
    stock_qty: qty,
    minStock: Number(p.minStock ?? p.min_stock ?? 5),
    buy: Number(p.buy ?? p.buy_price ?? 0),
    sell: Number(p.sell ?? p.sell_price ?? 0),
    expiry,
    expiry_date: expiry,
    daysLeft,
    days_left: daysLeft,
    status: p.status || "Safe",
    reorderRequested: Boolean(p.reorder_requested)
  };
});
    }
  } catch (err) {
    console.warn("Using local fallback products:", err);
  }
}
let products = [
  { id: 1, name: "Bread Loaf", category: "Bakery", qty: 8, minStock: 10, buy: 30, sell: 40, expiry: "2026-12-18", barcode: "8901000000011", supplier: "Local Bakery" },
  { id: 2, name: "Milk 1L", category: "Dairy", qty: 3, minStock: 10, buy: 52, sell: 60, expiry: "2026-12-19", barcode: "8901000000028", supplier: "Nandini Dairy" },
  { id: 3, name: "Juice", category: "Beverages", qty: 15, minStock: 8, buy: 55, sell: 70, expiry: "2027-01-03", barcode: "8901000000042", supplier: "FreshSip Foods" },
  { id: 4, name: "Biscuits", category: "Snacks", qty: 25, minStock: 12, buy: 40, sell: 50, expiry: "2027-01-08", barcode: "8901725010312", supplier: "Britannia Agency" },
  { id: 5, name: "Rice 5kg", category: "Grains", qty: 5, minStock: 15, buy: 240, sell: 280, expiry: "2027-08-13", barcode: "8901000000059", supplier: "Annapurna Traders" },
  { id: 6, name: "Sugar", category: "Grains", qty: 2, minStock: 10, buy: 42, sell: 48, expiry: "2027-06-15", barcode: "8901000000066", supplier: "Annapurna Traders" }
];

function getDaysRemaining(expiryStr) {
  const exp = new Date(expiryStr);
  return Math.ceil((exp - TODAY) / (1000 * 60 * 60 * 24));
}

function getTrafficStatus(days) {
  if (days < 0) return { label: "Expired", color: "grey", badge: "badge-grey", bar: "#64748b" };
  if (days < 7) return { label: "Urgent", color: "red", badge: "badge-red", bar: "#dc2626" };
  if (days <= 30) return { label: "Expiring soon", color: "yellow", badge: "badge-yellow", bar: "#d97706" };
  return { label: "Safe", color: "green", badge: "badge-green", bar: "#16a34a" };
}

const screenMeta = {
  "dashboard": ["Shop Dashboard", "Expiry status, low stock and alerts at a glance"],
  "add-product": ["Add Product", "Scan a barcode or enter product details"],
  "inventory": ["Product Inventory", "Manage products, quantities and expiry dates"],
  "expiry-alerts": ["Expiry Alert Dashboard", "Products grouped by remaining shelf life"],
  "smart-discount": ["Smart Discount", "Sell near-expiry stock before it expires"],
  "low-stock": ["Low-Stock Alerts", "Products that need restocking"],
  "staff": ["Staff Management", "Roles, permissions and activity records"],
  "reports": ["Reports and Analytics", "Inventory performance and stock value"]
};

function renderScreen(screen) {
  const [title, subtitle] = screenMeta[screen] || screenMeta.dashboard;
  document.getElementById("pageTitle").textContent = title;
  document.getElementById("pageSubtitle").textContent = subtitle;

  document.querySelectorAll(".nav-item").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.screen === screen);
  });

  const container = document.getElementById("contentArea");
  const enriched = products.map((p) => {
    const days = getDaysRemaining(p.expiry);
    return { ...p, days, status: getTrafficStatus(days) };
  });

  const urgentCount = enriched.filter((p) => p.status.color === "red").length;
  const soonCount = enriched.filter((p) => p.status.color === "yellow").length;
  const lowStockItems = enriched.filter((p) => p.qty < p.minStock);

  if (screen === "dashboard") {
    container.innerHTML = `
      <div class="kpi-grid">
        <div class="kpi-card kpi-navy"><div class="kpi-num">${products.length}</div><div class="kpi-label">Total products</div></div>
        <div class="kpi-card kpi-red"><div class="kpi-num">${urgentCount}</div><div class="kpi-label">Urgent (red)</div></div>
        <div class="kpi-card kpi-yellow"><div class="kpi-num">${soonCount}</div><div class="kpi-label">Expiring soon</div></div>
        <div class="kpi-card kpi-blue"><div class="kpi-num">${lowStockItems.length}</div><div class="kpi-label">Low stock</div></div>
      </div>

      <div class="two-col">
        <div class="card">
          <div class="card-title">Expiry Status by Product</div>
          ${enriched.map((item) => {
            const widthPct = Math.max(6, Math.min(100, Math.round((item.days / 240) * 100)));
            return `
              <div class="bar-row">
                <div class="bar-meta">
                  <span>${item.name}</span>
                  <span>${item.days < 0 ? "Expired" : item.days + " days"}</span>
                </div>
                <div class="bar-track">
                  <div class="bar-fill" style="width:${widthPct}%; background:${item.status.bar};"></div>
                </div>
              </div>
            `;
          }).join("")}
        </div>

        <div class="card">
          <div class="card-title">Recent Alerts</div>
          <p style="font-size:14px;"><span class="badge badge-red">Urgent</span> ${products.filter(p => Number(p.days_left ?? p.daysLeft ?? 999) <= 7).map(p => p.name).join(", ") || "None"} near expiry</p><p style="font-size:14px;"><span class="badge badge-yellow">Soon</span> ${products.filter(p => { const d = Number(p.days_left ?? p.daysLeft ?? 999); return d > 7 && d <= 30; }).map(p => p.name).join(", ") || "None"} in yellow window</p><p style="font-size:14px;"><span class="badge badge-green">Offer</span> Smart discount ready for near-expiry stock</p>
        </div>
      </div>
    `;
    return;
  }

  if (screen === "add-product") {
    container.innerHTML = `
      <div class="two-col">
        <div class="card">
          <div class="card-title">Scan or Enter Product</div>
          <button class="btn btn-navy" style="width:100%; margin-bottom:14px;" onclick="simulateOcrFill()">SCAN BARCODE &amp; READ LABEL (OCR + NLP)</button>
          <form id="addProdForm" onsubmit="handleAddProduct(event)">
            <div class="field"><label>Product name</label><input id="pName" required placeholder="e.g. Biscuits" /></div>
            <div class="form-grid">
              <div class="field"><label>Quantity</label><input id="pQty" type="number" value="25" required /></div>
              <div class="field"><label>Expiry date</label><input id="pExpiry" type="date" value="2027-01-08" required /></div>
            </div>
            <div class="form-grid">
              <div class="field"><label>Purchase price (₹)</label><input id="pBuy" type="number" value="40" required /></div>
              <div class="field"><label>Selling price (₹)</label><input id="pSell" type="number" value="50" required /></div>
            </div>
            <button class="btn btn-primary" type="submit">SAVE PRODUCT</button>
          </form>
        </div>

        <div class="card">
          <div class="card-title">Product Details Found (NLP + OCR Preview)</div>
          <p style="font-size:13px; margin-bottom:8px;"><strong>Barcode:</strong> 8901725010312</p>
          <p style="font-size:13px; margin-bottom:8px;"><strong>Category:</strong> Snacks</p>
          <p style="font-size:13px; margin-bottom:8px;"><strong>Supplier:</strong> Britannia Agency</p>
          <p style="font-size:13px; margin-bottom:8px;"><strong>Expiry (NLP Parsed):</strong> 2027-01-08</p>
          <p style="font-size:13px;"><strong>Status:</strong> <span class="badge badge-yellow">Expiring soon</span></p>
        </div>
      </div>
    `;
    return;
  }

  if (screen === "inventory") {
    container.innerHTML = `
      <div class="card">
        <div class="card-title">Product Inventory</div>
        <table>
          <thead>
            <tr><th>Product</th><th>Category</th><th>Quantity</th><th>Expiry Date</th><th>Days Left</th><th>Status</th></tr>
          </thead>
          <tbody>
            ${enriched.map((p) => `
              <tr>
                <td><strong>${p.name}</strong></td>
                <td>${p.category}</td>
                <td>${p.qty}</td>
                <td>${p.expiry}</td>
                <td>${p.days < 0 ? "Expired" : p.days + " days"}</td>
                <td><span class="badge ${p.status.badge}">${p.status.label}</span></td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    `;
    return;
  }

  if (screen === "expiry-alerts") {
    container.innerHTML = `
      <div class="kpi-grid" style="grid-template-columns: repeat(3, 1fr);">
        <div class="kpi-card" style="background:var(--green-bg); border:none;"><strong style="color:var(--green);">GREEN &gt; 30 days</strong></div>
        <div class="kpi-card" style="background:var(--yellow-bg); border:none;"><strong style="color:var(--yellow);">YELLOW 15–30 days</strong></div>
        <div class="kpi-card" style="background:var(--red-bg); border:none;"><strong style="color:var(--red);">RED &lt; 7 days</strong></div>
      </div>
      <div class="card">
        <div class="card-title">Alerts by Colour</div>
        ${enriched.map((p) => `
          <div style="display:flex; justify-content:space-between; align-items:center; padding:10px 0; border-bottom:1px solid var(--border);">
            <div><strong>${p.name}</strong> <span style="color:var(--muted); font-size:13px;">(${p.qty} in stock)</span></div>
            <span class="badge ${p.status.badge}">${p.days < 0 ? "Expired" : p.days + " days"}</span>
          </div>
        `).join("")}
      </div>
    `;
    return;
  }

  if (screen === "smart-discount") {
    const promotable = enriched.filter((p) => p.days >= 0 && p.days <= 30);
    const first = promotable[0] || enriched[2];
    const discounted = Math.round(first.sell * 0.8);
    container.innerHTML = `
      <div class="two-col">
        <div class="card">
          <div class="card-title">Near-Expiry Products</div>
          ${promotable.map((p) => {
            const discPrice = Math.round(p.sell * 0.8);
            return `
              <div style="padding:12px; border:1px solid var(--border); border-radius:8px; margin-bottom:10px;">
                <div style="display:flex; justify-content:space-between;"><strong>${p.name}</strong><span class="badge ${p.status.badge}">${p.days} days</span></div>
                <p style="font-size:13px; color:var(--muted); margin:6px 0;">₹${p.sell} → ₹${discPrice} (20% off)</p>
                <button class="btn btn-navy" style="font-size:12px; padding:6px 10px;" onclick="previewPoster('${p.name}', ${p.sell}, ${discPrice})">CREATE POSTER</button>
                <button class="btn btn-primary" style="font-size:12px; padding:6px 10px;" onclick="shareOffer('${p.name}', ${p.sell}, ${discPrice})">WHATSAPP</button>
              </div>
            `;
          }).join("")}
        </div>
        <div class="card" id="posterCard" style="background:#0b2545; color:#fff; text-align:center;">
          <p style="font-size:12px; letter-spacing:1px; color:#fbbf24;">SPECIAL OFFER</p>
          <h2 id="posterProduct" style="margin:10px 0;">${first.name.toUpperCase()}</h2>
          <div style="font-size:32px; font-weight:700; color:#fbbf24; margin:12px 0;">20% OFF</div>
          <p id="posterPrice" style="margin-bottom:16px;">Now ₹${discounted} (was ₹${first.sell})</p>
          <button class="btn btn-primary" style="width:100%;" onclick="shareOffer('${first.name}', ${first.sell}, ${discounted})">SHARE ON WHATSAPP</button>
        </div>
      </div>
    `;
    return;
  }

  if (screen === "low-stock") {
    container.innerHTML = `
      <div class="two-col">
        <div class="card">
          <div class="card-title">Products Below Minimum Stock</div>
          <table>
            <thead><tr><th>Product</th><th>Available</th><th>Minimum</th><th>Action</th></tr></thead>
            <tbody>
              ${lowStockItems.map((p) => `
                <tr>
                <td><span class="badge stock-risk-badge" data-product-id="${p.id}">Checking...</span></td>
                  <td><strong>${p.name}</strong></td>
                  <td style="color:var(--red); font-weight:700;">${p.qty}</td>
                  <td>${p.minStock}</td>
                  <td><button class="btn btn-primary" style="padding:5px 10px; font-size:12px;" onclick="handleReorder(${p.id}, '${p.name}', ${p.minStock})">Reorder</button></td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
        <div class="card">
          <div class="card-title">Daily Stock Summary</div>
          <p style="font-size:14px; margin-bottom:10px;"><strong>${lowStockItems.length} products need restocking today.</strong></p>
          <ul style="padding-left:18px; margin-bottom:16px; font-size:13px;">
            ${lowStockItems.map((p) => `<li>${p.name} — ${p.qty} left</li>`).join("")}
          </ul>
          <button class="btn btn-primary" style="width:100%;" onclick="sendLowStockWhatsapp()">SEND ON WHATSAPP</button>
        </div>
      </div>
    `;
    lowStockItems.forEach((p) => {
  const badgeEl = container.querySelector(`.stock-risk-badge[data-product-id="${p.id}"]`);
  if (!badgeEl) return;

  getStockRisk(p)
    .then((prediction) => {
      const badge = formatRiskLabel(prediction);
      badgeEl.textContent = badge.text;
      badgeEl.className = `badge stock-risk-badge ${badge.className}`;
    })
    .catch(() => {
      badgeEl.textContent = "Risk unavailable";
    });
});
    return;
  }

  if (screen === "staff") {
    container.innerHTML = `
      <div class="two-col">
        <div class="card">
          <div class="card-title">Staff and Roles</div>
          <p style="margin-bottom:10px;"><strong>Owner</strong> — Full application access <span class="badge badge-green">Full</span></p>
          <p style="margin-bottom:10px;"><strong>Manager</strong> — Manage inventory and reports <span class="badge badge-yellow">Manage</span></p>
          <p style="margin-bottom:14px;"><strong>Staff</strong> — Add products, update quantities <span class="badge badge-grey">Limited</span></p>
          <button class="btn btn-navy" onclick="addStaffMember()">ADD STAFF MEMBER</button>
        </div>
        <div class="card">
          <div class="card-title">Activity Log</div>
          <div id="activityLogList">
            <p style="font-size:13px; margin-bottom:8px;"><strong>Sold 1 Milk</strong> — Staff · 10:42</p>
            <p style="font-size:13px; margin-bottom:8px;"><strong>Added Bread ×8</strong> — Staff · 09:15</p>
            <p style="font-size:13px;"><strong>Removed expired item</strong> — Owner · Yesterday</p>
          </div>
        </div>
      </div>
    `;
    return;
  }

  container.innerHTML = `
    <div class="kpi-grid">
      <div class="kpi-card kpi-navy"><div class="kpi-num">${products.length}</div><div class="kpi-label">Products sold</div></div>
      <div class="kpi-card kpi-red"><div class="kpi-num">4</div><div class="kpi-label">Expired quantity</div></div>
      <div class="kpi-card kpi-yellow"><div class="kpi-num">${soonCount}</div><div class="kpi-label">Near expiry</div></div>
      <div class="kpi-card kpi-blue"><div class="kpi-num">₹3,400</div><div class="kpi-label">Near-expiry value</div></div>
    </div>
    <div class="card">
      <div class="card-title">Monthly Inventory Summary</div>
      <p style="font-size:14px; margin-bottom:8px;"><strong>Total products:</strong> ${products.length}</p>
      <p style="font-size:14px; margin-bottom:8px;"><strong>Low-stock products:</strong> ${lowStockItems.length}</p>
      <p style="font-size:14px; margin-bottom:8px;"><strong>Stock value at cost:</strong> ₹48,200</p>
      <p style="font-size:14px;"><strong>Estimated profit:</strong> ₹6,150</p>
    </div>
  `;
}

function simulateOcrFill() {
  document.getElementById("pName").value = "Biscuits";
  document.getElementById("pQty").value = 25;
  document.getElementById("pExpiry").value = "2027-01-08";
  document.getElementById("pBuy").value = 40;
  document.getElementById("pSell").value = 50;
}

async function handleAddProduct(e) {
  e.preventDefault();

  const name = document.getElementById("pName").value.trim();
  const stock_qty = Number(document.getElementById("pQty").value) || 1;
  const raw_label = document.getElementById("pExpiry").value.trim();
  const buy = Number(document.getElementById("pBuy")?.value) || 0;
  const sell = Number(document.getElementById("pSell")?.value) || 0;

  const res = await fetch("http://127.0.0.1:5000/api/products", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name,
      category: "General",
      raw_label,
      stock_qty,
      buy,
      sell
    })
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    alert(data.error || "Failed to save product to backend.");
    return;
  }

  const refreshRes = await fetch("http://127.0.0.1:5000/api/products");
  if (refreshRes.ok) {
    const fresh = await refreshRes.json();
    products = fresh.products || products;
  }

  alert("Product saved to inventory!");
  renderScreen("inventory");
}

function handleReorder(id, name, minStock) {
  const item = products.find((p) => p.id === id);
  if (item) {
    item.qty = minStock;
    alert("Reorder placed for " + name + "! Stock updated to " + minStock + ".");
    renderScreen("low-stock");
  }
}

function previewPoster(name, oldPrice, newPrice) {
  const prodEl = document.getElementById("posterProduct");
  const priceEl = document.getElementById("posterPrice");
  if (prodEl && priceEl) {
    prodEl.textContent = name.toUpperCase();
    priceEl.textContent = "Now ₹" + newPrice + " (was ₹" + oldPrice + ")";
  }
}

function shareOffer(name, oldPrice, newPrice) {
  alert("WhatsApp offer ready for " + name + ": 20% OFF — Now ₹" + newPrice + " (was ₹" + oldPrice + ").");
}

function sendLowStockWhatsapp() {
  const lowItems = products.filter((p) => p.qty < p.minStock).map((p) => p.name + " (" + p.qty + " left)");
  alert("WhatsApp restock alert prepared for: " + (lowItems.length ? lowItems.join(", ") : "No low-stock items"));
}

function addStaffMember() {
  const staffName = prompt("Enter new staff member's name:");
  if (!staffName) return;
  const role = prompt("Enter role (Manager or Staff):", "Staff") || "Staff";
  const log = document.getElementById("activityLogList");
  if (log) {
    const entry = document.createElement("p");
    entry.style.fontSize = "13px";
    entry.style.marginBottom = "8px";
    entry.innerHTML = "<strong>Added " + staffName + " (" + role + ")</strong> — Owner · Just now";
    log.prepend(entry);
  }
  alert(staffName + " added as " + role + ".");
}

document.getElementById("navList").addEventListener("click", (e) => {
  const btn = e.target.closest(".nav-item");
  if (btn) renderScreen(btn.dataset.screen);
});

(async () => {
  await loadProductsFromBackend();
  renderScreen("dashboard");
})();
const roles = ["SHOPKEEPER", "MANAGER", "STAFF"];
let roleIndex = 0;

const roleBadge = document.querySelector(".role-badge");
if (roleBadge) {
  roleBadge.style.cursor = "pointer";
  roleBadge.addEventListener("click", () => {
    roleIndex = (roleIndex + 1) % roles.length;
    roleBadge.textContent = roles[roleIndex] + " ▾";
  });
}