
document.addEventListener("DOMContentLoaded", () => {
    const token = localStorage.getItem("token");

    if (!token) {
        window.location.href = "/auth/login";
        return;
    }

    document.getElementById("navUsername").textContent =
        localStorage.getItem("username") || "User";

    document.getElementById("logoutBtn").addEventListener("click", logout);

    const reviewsContainer = document.getElementById("reviewsContainer");

    reviewsContainer.addEventListener("click", (event) => {
        const button = event.target.closest("button[data-action]");

        if (!button) return;

        if (button.dataset.action === "create-comment") {
            const parentId = button.dataset.parentCommentId
                ? Number(button.dataset.parentCommentId)
                : null;

            createComment(Number(button.dataset.reviewId), parentId);
        }

        if (button.dataset.action === "delete-comment") {
            deleteComment(
                Number(button.dataset.commentId),
                Number(button.dataset.reviewId)
            );
        }

        if (button.dataset.action === "edit-review") {
            const reviewId = button.dataset.reviewId;
            const reviewText = button.dataset.reviewText;
            const rating = button.dataset.rating;

            updateReview(reviewId, rating, reviewText);
        }

        if (button.dataset.action === "delete-review") {
            deleteReview(Number(button.dataset.reviewId));
        }
    });

    const productId = localStorage.getItem("selectedProductId");
    const productName = localStorage.getItem("selectedProductName");
    const mode = localStorage.getItem("reviewPageMode") || "view";

    if (!productId) {
        document.getElementById("reviewsContainer").textContent =
            "No product selected. Please return to the products page.";
        document.getElementById("reviewCount").textContent = "0 reviews";
        document.getElementById("reviewFormSection").classList.add("hidden");
        return;
    }

    document.getElementById("productName").textContent =
        productName || "Product Reviews";

    const formSection = document.getElementById("reviewFormSection");

    if (mode === "view") {
        formSection.classList.add("hidden");
    } else {
        formSection.classList.remove("hidden");
    }

    document.getElementById("reviewForm")
        .addEventListener("submit", createReview);

    loadReviews(productId);
});


async function loadReviews(productId) {
    const token = localStorage.getItem("token");
    const container = document.getElementById("reviewsContainer");
    const count = document.getElementById("reviewCount");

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

        const reviews = data.reviews || [];

        count.textContent =
            `${reviews.length} review${reviews.length !== 1 ? "s" : ""}`;

        renderReviews(reviews);

    } catch (err) {
        container.textContent = err.message;
        count.textContent = "Unable to load reviews";
    }
}


function renderReviews(reviews) {
    const container = document.getElementById("reviewsContainer");

    if (!reviews || reviews.length === 0) {
        container.innerHTML =
            "<p>No reviews yet. Be the first to review this product.</p>";
        return;
    }

    const currentMemberId = Number(localStorage.getItem("memberId"));

    container.innerHTML = reviews.map(review => `
        <div class="review-card">
            <h3>${escapeHTML(review.username)}</h3>

            <p class="review-rating">
                Rating: ${escapeHTML(review.rating)}/5
            </p>

            <p>${escapeHTML(review.reviewText)}</p>

            <small>${formatDate(review.createdAt)}</small>

            ${currentMemberId === Number(review.memberId) ? `
                <div class="review-actions">
                    <button type="button" data-action="edit-review" data-review-id="${review.reviewId}">
                        Edit Review
                    </button>
                    <button type="button" data-action="delete-review" data-review-id="${review.reviewId}">
                        Delete Review
                    </button>
                </div>
            ` : ""}

            <div class="comments-section">
                <h4>Comments</h4>

                <div
                    id="comments-${review.reviewId}"
                    data-author-id="${review.memberId}"
                >
                    <div id="comments-list-${review.reviewId}">
                        Loading comments...
                    </div>

                    ${currentMemberId !== Number(review.memberId) ? `
                        <div class="comment-form">
                            <textarea
                                id="comment-text-${review.reviewId}"
                                placeholder="Write a comment..."
                            ></textarea>

                            <button type="button" data-action="create-comment" data-review-id="${review.reviewId}">
                                Post Comment
                            </button>
                        </div>
                    ` : `
                        <p>You can reply to comments below as the review author.</p>
                    `}
                </div>
            </div>
        </div>
    `).join("");

    reviews.forEach(review => {
        loadComments(review.reviewId, review.memberId);
    });
}


async function loadComments(reviewId, reviewAuthorId = null) {
    const token = localStorage.getItem("token");
    const container = document.getElementById(`comments-${reviewId}`);

    if (!container) return;

    try {
        const authorId = reviewAuthorId ??
            Number(container.dataset.authorId);

        const response = await fetch(`/api/comments/review/${reviewId}`, {
            headers: {
                Authorization: `Bearer ${token}`
            }
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Unable to load comments.");
        }

        renderComments(reviewId, data.comments, authorId);

    } catch (err) {
        const list = document.getElementById(`comments-list-${reviewId}`);
        if (list) list.textContent = err.message;
    }
}


function renderComments(reviewId, comments, reviewAuthorId) {
    const container = document.getElementById(`comments-list-${reviewId}`);

    if (!container) return;

    if (!comments || comments.length === 0) {
        container.innerHTML = "<p>No comments yet.</p>";
        return;
    }

    const currentMemberId = Number(localStorage.getItem("memberId"));
    const authorId = Number(reviewAuthorId);

    const commentMap = new Map();

    comments.forEach(comment => {
        commentMap.set(Number(comment.commentId), {
            ...comment,
            children: []
        });
    });

    const roots = [];

    commentMap.forEach(comment => {
        if (comment.parentCommentId !== null) {
            const parent = commentMap.get(Number(comment.parentCommentId));

            if (parent) {
                parent.children.push(comment);
            } else {
                roots.push(comment);
            }
        } else {
            roots.push(comment);
        }
    });

    function renderComment(comment) {
        const isOwner = Number(comment.memberId) === currentMemberId;

        const canReply =
            currentMemberId === authorId &&
            Number(comment.memberId) !== authorId;

        return `
            <div class="comment-card">
                <strong>${escapeHTML(comment.username)}</strong>

                <p>${escapeHTML(comment.commentText)}</p>

                <small>${formatDate(comment.createdAt)}</small>

                ${isOwner ? `
                    <button type="button" data-action="delete-comment" data-comment-id="${comment.commentId}" data-review-id="${reviewId}">
                        Delete
                    </button>
                ` : ""}

                ${canReply ? `
                    <div class="reply-form">
                        <textarea
                            id="reply-text-${comment.commentId}"
                            placeholder="Write a reply..."
                        ></textarea>

                        <button type="button" data-action="create-comment" data-review-id="${reviewId}" data-parent-comment-id="${comment.commentId}">
                            Reply
                        </button>
                    </div>
                ` : ""}

                ${comment.children.map(child => renderComment(child)).join("")}
            </div>
        `;
    }

    container.innerHTML = roots.length === 0
        ? "<p>No comments yet.</p>"
        : roots.map(comment => renderComment(comment)).join("");
}


async function createComment(reviewId, parentCommentId = null) {
    const token = localStorage.getItem("token");

    const textareaId = parentCommentId === null
        ? `comment-text-${reviewId}`
        : `reply-text-${parentCommentId}`;

    const textarea = document.getElementById(textareaId);

    if (!textarea) return;

    const commentText = textarea.value.trim();

    if (!commentText) {
        alert("Please enter a comment.");
        return;
    }

    try {
        const response = await fetch("/api/comments/create", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`
            },
            body: JSON.stringify({
                reviewId,
                parentCommentId,
                commentText
            })
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Unable to post comment.");
        }

        textarea.value = "";

        const container = document.getElementById(`comments-${reviewId}`);

        await loadComments(
            reviewId,
            Number(container.dataset.authorId)
        );

    } catch (err) {
        alert(err.message);
    }
}


async function deleteComment(commentId, reviewId) {
    if (!confirm("Are you sure you want to delete this comment?")) {
        return;
    }

    const token = localStorage.getItem("token");

    try {
        const response = await fetch(`/api/comments/delete/${commentId}`, {
            method: "DELETE",
            headers: {
                Authorization: `Bearer ${token}`
            }
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Unable to delete comment.");
        }

        const container = document.getElementById(`comments-${reviewId}`);

        await loadComments(
            reviewId,
            Number(container.dataset.authorId)
        );

    } catch (err) {
        alert(err.message);
    }
}


async function createReview(event) {
    event.preventDefault();

    const token = localStorage.getItem("token");
    const productId = localStorage.getItem("selectedProductId");
    const rating = document.getElementById("rating").value;
    const reviewText = document.getElementById("reviewText").value.trim();
    const message = document.getElementById("message");

    message.textContent = "";
    message.className = "";

    if (!rating || !reviewText) {
        message.textContent = "Please enter a rating and review.";
        message.className = "error";
        return;
    }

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
        message.className = "success";

        document.getElementById("reviewForm").reset();

        await loadReviews(productId);

    } catch (err) {
        message.textContent = err.message;
        message.className = "error";
    }
}



async function updateReview(reviewId) {
    const token = localStorage.getItem("token");

    const rating = prompt("Enter your new rating (1-5):");
    if (rating === null) return;

    const reviewText = prompt("Enter your updated review:");
    if (reviewText === null) return;

    if (!Number.isInteger(Number(rating)) ||
        Number(rating) < 1 || Number(rating) > 5 ||
        !reviewText.trim()) {
        alert("Enter a rating from 1 to 5 and a review.");
        return;
    }

    try {
        const response = await fetch(`/api/reviews/update/${reviewId}`, {
            method: "PUT",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`
            },
            body: JSON.stringify({
                rating: Number(rating),
                reviewText: reviewText.trim()
            })
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Unable to update review.");
        }

        alert("Review updated successfully.");
        await loadReviews(localStorage.getItem("selectedProductId"));

    } catch (err) {
        alert(err.message);
    }
}


async function deleteReview(reviewId) {
    if (!confirm("Are you sure you want to delete this review? Its comments will also be deleted.")) {
        return;
    }

    const token = localStorage.getItem("token");

    try {
        const response = await fetch(`/api/reviews/delete/${reviewId}`, {
            method: "DELETE",
            headers: {
                Authorization: `Bearer ${token}`
            }
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Unable to delete review.");
        }

        alert("Review deleted successfully.");
        await loadReviews(localStorage.getItem("selectedProductId"));

    } catch (err) {
        alert(err.message);
    }
}
function formatDate(value) {
    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return "Date unavailable";
    }

    return date.toLocaleString();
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

