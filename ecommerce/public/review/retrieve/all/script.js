
document.addEventListener("DOMContentLoaded", () => {
    const token = localStorage.getItem("token");

    if (!token) {
        window.location.href = "/auth/login";
        return;
    }

    document.getElementById("navUsername").textContent =
        localStorage.getItem("username") || "User";

    document.getElementById("logoutBtn").addEventListener("click", logout);

    document.getElementById("reviewsContainer").addEventListener("click", event => {
        const button = event.target.closest("button[data-action]");
        if (!button) return;

        const reviewId = Number(button.dataset.reviewId);
        if (!Number.isInteger(reviewId) || reviewId <= 0) return;

        if (button.dataset.action === "view-discussion") {
    const productId = Number(button.dataset.productId);

    if (!Number.isInteger(productId) || productId <= 0) {
        return;
    }

    window.location.href =
        `/product/retrieve/${productId}#review-${reviewId}`;
}

if (button.dataset.action === "edit-review") {
    updateReview(reviewId);
}

if (button.dataset.action === "delete-review") {
    deleteReview(reviewId);
}
    });

    loadMyReviews();
});

async function loadMyReviews() {
    const container = document.getElementById("reviewsContainer");
    const count = document.getElementById("reviewCount");

    try {
        const response = await fetch("/api/reviews/mine", {
            headers: {
                Authorization: `Bearer ${localStorage.getItem("token")}`
            }
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Unable to load your reviews.");
        }

        const reviews = data.reviews || [];

        count.textContent =
            `${reviews.length} review${reviews.length !== 1 ? "s" : ""}`;

        renderReviews(reviews);

    } catch (error) {
        console.error(error);
        container.textContent = error.message;
        count.textContent = "Unable to load reviews";
    }
}

function renderReviews(reviews) {
    const container = document.getElementById("reviewsContainer");

    if (!reviews.length) {
        container.innerHTML = "<p>You have not written any reviews yet.</p>";
        return;
    }

    container.innerHTML = reviews.map(review => `
        <article class="review-card">
            <h3>${escapeHTML(review.productName || "Product")}</h3>

            <div class="review-rating" aria-label="${Number(review.rating)} out of 5 stars">
                ${renderStars(review.rating)}
            </div>

            <p>${escapeHTML(review.reviewText)}</p>

            <small>${formatDate(review.createdAt)}</small>

            <div class="review-actions">
    <button type="button"
        data-action="view-discussion"
        data-review-id="${review.reviewId}"
        data-product-id="${review.productId}">
        View Discussion
    </button>

    <button type="button"
        data-action="edit-review"
        data-review-id="${review.reviewId}">
        Edit Review
    </button>

    <button type="button"
        data-action="delete-review"
        data-review-id="${review.reviewId}">
        Delete Review
    </button>
</div>
        </article>
    `).join("");
}

function renderStars(rating) {
    const value = Math.max(0, Math.min(5, Number(rating) || 0));
    return "★".repeat(value) + "☆".repeat(5 - value);
}

function updateReview(reviewId) {
    window.location.href = `/review/update?id=${reviewId}`;
}

function deleteReview(reviewId) {
    window.location.href = `/review/delete?id=${reviewId}`;
}

function formatDate(value) {
    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return "Date unavailable";
    }

    return date.toLocaleString();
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

function logout() {
    localStorage.clear();
    window.location.href = "/auth/login";
}
