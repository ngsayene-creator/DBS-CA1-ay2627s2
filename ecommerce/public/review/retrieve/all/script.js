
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

                <div
    id="comments-${review.reviewId}"
    data-author-id="${review.memberId}"
>

<div id="comments-list-${review.reviewId}">
    Loading comments...
</div>

                ${Number(localStorage.getItem("memberId")) !== Number(review.memberId) ? `
    <div class="comment-form">
        <textarea
            id="comment-text-${review.reviewId}"
            placeholder="Write a comment..."
        ></textarea>

        <button onclick="createComment(${review.reviewId})">
            Post Comment
        </button>
    </div>
` : `
    <p>You can reply to comments below as the review author.</p>
`}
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
        container.textContent = err.message;
    }
}





function renderComments(reviewId, comments, reviewAuthorId) {
    const container = document.getElementById(`comments-list-${reviewId}`);
    const currentMemberId = Number(localStorage.getItem("memberId"));
    const authorId = Number(reviewAuthorId);

    if (!comments || comments.length === 0) {
        container.innerHTML = "<p>No comments yet.</p>";
    }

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
            <div class="comment-card"
                 style="margin-left: 24px;">

                <strong>${escapeHTML(comment.username)}</strong>

                <p>${escapeHTML(comment.commentText)}</p>

                <small>
                    ${new Date(comment.createdAt).toLocaleString()}
                </small>

                ${isOwner ? `
                    <button onclick="deleteComment(${comment.commentId}, ${reviewId})">
                        Delete
                    </button>
                ` : ""}

                ${canReply ? `
                    <div class="reply-form">
                        <textarea
                            id="reply-text-${comment.commentId}"
                            placeholder="Write a reply..."
                        ></textarea>

                        <button onclick="createComment(${reviewId}, ${comment.commentId})">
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
        await loadComments(reviewId, Number(container.dataset.authorId));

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

        await loadComments(reviewId);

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
