
document.addEventListener("DOMContentLoaded", () => {
    const token = localStorage.getItem("token");

    if (!token) {
        window.location.href = "/auth/login";
        return;
    }

    document.getElementById("navUsername").textContent =
        localStorage.getItem("username") || "User";

    const productId = localStorage.getItem("selectedProductId");
    const productName = localStorage.getItem("selectedProductName");

    if (!productId) {
        document.getElementById("reviewsContainer").textContent =
            "No product selected. Please return to the product page.";
        return;
    }

    document.getElementById("productName").textContent =
        productName || "Product Reviews";

    loadReviews(productId);
    document.getElementById("reviewForm").addEventListener("submit", createReview);
    document.getElementById("logoutBtn").addEventListener("click", logout);
});

async function loadReviews(productId) {
    const token = localStorage.getItem("token");
    const container = document.getElementById("reviewsContainer");

    try {
        const response = await fetch(`/api/reviews/product/${productId}`, {
            headers: {
                Authorization: `Bearer ${token}`
            }
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Unable to load reviews.");
        }

        renderReviews(data.reviews);
    } catch (err) {
        container.textContent = err.message;
    }
}


function renderReviews(reviews) {
    const container = document.getElementById("reviewsContainer");

    if (!reviews || reviews.length === 0) {
        container.innerHTML = "<p>No reviews yet. Be the first to review this product.</p>";
        return;
    }

    container.innerHTML = reviews.map(review => `
        <div class="review-card">
            <h3>${escapeHTML(review.username)}</h3>
            <p class="review-rating">Rating: ${review.rating}/5</p>
            <p>${escapeHTML(review.reviewText)}</p>
            <small>${new Date(review.createdAt).toLocaleString()}</small>

            <div class="comments-section">
                <h4>Comments</h4>

                <div id="comments-${review.reviewId}">
                    Loading comments...
                </div>

                <div class="comment-form">
                    <textarea
                        id="comment-text-${review.reviewId}"
                        placeholder="Write a comment..."
                    ></textarea>

                    <button onclick="createComment(${review.reviewId})">
                        Post Comment
                    </button>
                </div>
            </div>
        </div>
    `).join("");

    reviews.forEach(review => {
        loadComments(review.reviewId);
    });
}


async function loadComments(reviewId) {
    const token = localStorage.getItem("token");
    const container = document.getElementById(`comments-${reviewId}`);

    try {
        const response = await fetch(`/api/comments/review/${reviewId}`, {
            headers: {
                Authorization: `Bearer ${token}`
            }
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Unable to load comments.");
        }

        renderComments(reviewId, data.comments);
    } catch (err) {
        container.textContent = err.message;
    }
}


async function createReview(event) {
    event.preventDefault();

    const token = localStorage.getItem("token");
    const productId = localStorage.getItem("selectedProductId");
    const rating = document.getElementById("rating").value;
    const reviewText = document.getElementById("reviewText").value.trim();
    const message = document.getElementById("message");

    try {
        const response = await fetch("/api/reviews/create", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`
            },
            body: JSON.stringify({
                productId: Number(productId),
                rating: Number(rating),
                reviewText
            })
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Unable to create review.");
        }

        message.textContent = "Review submitted successfully.";
        document.getElementById("reviewForm").reset();

        await loadReviews(productId);
    } catch (err) {
        message.textContent = err.message;
    }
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
