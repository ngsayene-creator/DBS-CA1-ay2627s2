let allProducts = [];

document.addEventListener("DOMContentLoaded", () => {
  const username = localStorage.getItem("username") || "User";
  document.getElementById("navUsername").textContent = username;

  const token = localStorage.getItem("token");
  if (!token) {
    window.location.href = "/auth/login";
    return;
  }
  loadProducts();
});

async function loadProducts() {
  const token = localStorage.getItem("token");
  try {
    const res = await fetch("/api/product/retrieve/all", {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    if (data.success) {
      allProducts = data.products;
      renderProducts(allProducts);
    } else {
      showError(data.message);
    }
  } catch (err) {
    showError("Failed to load products. Please try again.");
  }
}

function renderProducts(products) {
    const grid = document.getElementById("productGrid");
    const countEl = document.getElementById("productCount");

    countEl.textContent =
        `Showing ${products.length} product${products.length !== 1 ? "s" : ""}`;

    if (products.length === 0) {
        grid.innerHTML = `
            <div class="no-results">
                <h3>No products found</h3>
                <p>Try adjusting your search or filter.</p>
            </div>`;
        return;
    }

    grid.innerHTML = products.map(p => {
        const productId = Number(p.id);
        const productName = String(p.name || "Unnamed Product");
        const stockQuantity = Number(p.stockQuantity) || 0;
        const unitPrice = Number(p.unitPrice);

        const stockClass =
            stockQuantity === 0 ? "out" :
            stockQuantity < 20 ? "low" : "";

        const stockLabel =
            stockQuantity === 0 ? "Out of Stock" :
            `${stockQuantity} in stock`;

        return `
            <div class="product-card">
                <div class="product-image-wrapper">
                    <div class="product-image-placeholder"> </div>
                    <span class="product-type-badge">
                        ${escapeHTML(p.productType || "Bottle")}
                    </span>
                </div>

                <div class="product-body">
                    <div class="product-name">
                        ${escapeHTML(productName)}
                    </div>

                    <div class="product-description">
                        ${escapeHTML(p.description || "No description available.")}
                    </div>

                    <div class="product-country">
                        Made in ${escapeHTML(p.country || "N/A")}
                    </div>

                    <div class="product-meta">
                        <span class="product-price">
                            S$${Number.isFinite(unitPrice) ? unitPrice.toFixed(2) : "0.00"}
                        </span>

                        <span class="product-stock ${stockClass}">
                            ${stockLabel}
                        </span>
                    </div>

                    <div class="product-actions">
                        <button
                            class="btn-view-reviews"
                            data-product-id="${productId}"
                            data-mode="view">
                            View Reviews
                        </button>

                        <button
                            class="btn-write-review"
                            data-product-id="${productId}"
                            data-mode="write">
                            Write a Review
                        </button>
                    </div>
                </div>
            </div>
        `;
    }).join("");

    grid.querySelectorAll("button[data-product-id]").forEach(button => {
        button.addEventListener("click", () => {
            const productId = Number(button.dataset.productId);

            if (!Number.isInteger(productId) || productId <= 0) {
                return;
            }

            openProductReviews(
                productId,
                "",
                button.dataset.mode
            );
        });
    });
}

function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[character]);
}

function filterProducts() {
    const search = document.getElementById("searchInput").value.trim().toLowerCase();
    const category = document.getElementById("categoryFilter").value;
    const sort = document.getElementById("sortFilter").value;

    let filtered = allProducts.filter(p => {
        const name = String(p.name || "").toLowerCase();
        const description = String(p.description || "").toLowerCase();

        const matchSearch =
            name.includes(search) || description.includes(search);

        const matchCategory =
            !category || p.productType === category;

        return matchSearch && matchCategory;
    });

    if (sort === "price-asc") {
        filtered.sort((a, b) => Number(a.unitPrice) - Number(b.unitPrice));
    } else if (sort === "price-desc") {
        filtered.sort((a, b) => Number(b.unitPrice) - Number(a.unitPrice));
    } else if (sort === "name-asc") {
        filtered.sort((a, b) =>
            String(a.name || "").localeCompare(String(b.name || ""))
        );
    }

    renderProducts(filtered);
}

function openProductReviews(productId, productName, mode) {
    if (mode === "write") {
        window.location.href = `/review/create?productId=${productId}`;
        return;
    }

    window.location.href = `/product/retrieve/${productId}`;
}



function logout() {
  localStorage.clear();
  window.location.href = "/auth/login";
}

function showError(msg) {
  const el = document.getElementById("message");
  el.textContent = msg;
  el.className = "message error";
}