
document.addEventListener("DOMContentLoaded", () => {
    const token = localStorage.getItem("token");

    if (!token) {
        window.location.href = "/auth/login";
        return;
    }

    document.getElementById("navUsername").textContent =
        localStorage.getItem("username") || "User";

    document.getElementById("logoutBtn").addEventListener("click", logout);

    loadProducts();
});

async function loadProducts() {
    const token = localStorage.getItem("token");
    const grid = document.getElementById("productGrid");

    try {
        const response = await fetch("/api/product/retrieve/all", {
            headers: {
                Authorization: `Bearer ${token}`
            }
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Unable to load products.");
        }

        renderProducts(data.products);
    } catch (err) {
        grid.textContent = err.message;
    }
}

function renderProducts(products) {
    const grid = document.getElementById("productGrid");

    if (!products || products.length === 0) {
        grid.textContent = "No products available.";
        return;
    }

    grid.innerHTML = products.map(product => `
        <div class="product-card">
            <h3>${escapeHTML(product.name)}</h3>
            <p>${escapeHTML(product.description || "No description available.")}</p>
            <p>Price: S$${Number(product.unitPrice).toFixed(2)}</p>
            <button onclick="selectProduct(${Number(product.id)})">
                Select Product
            </button>
        </div>
    `).join("");
}

function selectProduct(productId) {
    const products = document.querySelectorAll(".product-card");
    const selectedCard = Array.from(products).find(card =>
        card.querySelector("button").getAttribute("onclick") ===
        `selectProduct(${productId})`
    );

    if (!selectedCard) {
        return;
    }

    const productName = selectedCard.querySelector("h3").textContent;

    localStorage.setItem("selectedProductId", productId);
    localStorage.setItem("selectedProductName", productName);

    window.location.href = "/review/retrieve/all";
}

function logout() {
    localStorage.clear();
    window.location.href = "/auth/login";
}

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[character]);
}
