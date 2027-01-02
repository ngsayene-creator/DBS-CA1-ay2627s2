
let selectedProduct = null;

document.addEventListener("DOMContentLoaded", () => {
    const token = localStorage.getItem("token");

    if (!token) {
        window.location.href = "/auth/login";
        return;
    }

    document.getElementById("navUsername").textContent =
        localStorage.getItem("username") || "User";

    document.getElementById("logoutBtn").addEventListener("click", logout);

    // Create a container for the review form.
    const formContainer = document.createElement("section");
    formContainer.id = "reviewFormContainer";
    formContainer.className = "review-form-section";
    formContainer.hidden = true;

    document.getElementById("productGrid").after(formContainer);

    loadProducts();
});

async function loadProducts() {
    const grid = document.getElementById("productGrid");

    try {
        const response = await fetch("/api/product/retrieve/all", {
            headers: {
                Authorization: `Bearer ${localStorage.getItem("token")}`
            }
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Unable to load products.");
        }

        renderProducts(data.products);

// Automatically select a product if one was passed in the URL.
const requestedProductId = Number(
    new URLSearchParams(window.location.search).get("productId")
);

if (requestedProductId) {
    selectedProduct = data.products.find(
        product => Number(product.id) === requestedProductId
    );

    if (selectedProduct) {
        showReviewForm();
    }
}
    } catch (error) {
        grid.textContent = error.message;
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
            <button type="button" data-product-id="${Number(product.id)}">
                Select Product
            </button>
        </div>
    `).join("");

    grid.querySelectorAll("[data-product-id]").forEach(button => {
        button.addEventListener("click", () => {
            const productId = Number(button.dataset.productId);
            selectedProduct = products.find(
                product => Number(product.id) === productId
            );

            if (selectedProduct) {
                showReviewForm();
            }
        });
    });
}

function showReviewForm() {
    const container = document.getElementById("reviewFormContainer");

    container.hidden = false;
    container.innerHTML = `
        <h2>Write a Review</h2>
        <p>Product: <strong>${escapeHTML(selectedProduct.name)}</strong></p>

        <form id="reviewForm">
            <label for="rating">Your Rating</label>
            <select id="rating" required>
                <option value="">Select a rating</option>
                <option value="5">5 stars</option>
                <option value="4">4 stars</option>
                <option value="3">3 stars</option>
                <option value="2">2 stars</option>
                <option value="1">1 star</option>
            </select>

            <label for="reviewText">Your Review</label>
            <textarea
                id="reviewText"
                rows="4"
                maxlength="2000"
                placeholder="Share your thoughts about this product..."
                required
            ></textarea>

            <button type="submit">Submit Review</button>
            <button type="button" id="cancelReviewBtn">Cancel</button>
        </form>
    `;

    container.scrollIntoView({ behavior: "smooth" });

    document.getElementById("reviewForm")
        .addEventListener("submit", createReview);

    document.getElementById("cancelReviewBtn")
        .addEventListener("click", () => {
            container.hidden = true;
            container.innerHTML = "";
            selectedProduct = null;
        });
}

async function createReview(event) {
    event.preventDefault();

    if (!selectedProduct) {
        showMessage("Please select a product first.", "error");
        return;
    }

    const rating = Number(document.getElementById("rating").value);
    const reviewText = document.getElementById("reviewText").value.trim();

    if (!rating || rating < 1 || rating > 5 || !reviewText) {
        showMessage("Please provide a rating and review.", "error");
        return;
    }

    const submitButton = event.target.querySelector(
        'button[type="submit"]'
    );

    submitButton.disabled = true;

    try {
        const response = await fetch("/api/reviews/create", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${localStorage.getItem("token")}`
            },
            body: JSON.stringify({
                productId: Number(selectedProduct.id),
                rating,
                reviewText
            })
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Failed to submit review.");
        }

        showMessage("Review submitted successfully.", "success");

        document.getElementById("reviewForm").reset();

        setTimeout(() => {
            window.location.href = "/review/retrieve/all";
        }, 1200);

    } catch (error) {
        showMessage(error.message, "error");
        submitButton.disabled = false;
    }
}

let messageTimeout;

function showMessage(message, type) {
    const messageElement = document.getElementById("message");

    clearTimeout(messageTimeout);

    messageElement.textContent = message;
    messageElement.className = `message ${type}`;

    messageTimeout = setTimeout(() => {
        messageElement.textContent = "";
        messageElement.className = "message";
    }, 4000);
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
