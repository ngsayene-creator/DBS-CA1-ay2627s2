
let currentProductId = null;
let currentMemberId = Number(localStorage.getItem("memberId"));

document.addEventListener("DOMContentLoaded", () => {
    const token = localStorage.getItem("token");

    if (!token) {
        window.location.href = "/auth/login";
        return;
    }

    document.getElementById("navUsername").textContent =
        localStorage.getItem("username") || "User";

    document.getElementById("logoutBtn").addEventListener("click", logout);
    

    const pathParts = window.location.pathname.split("/");
    currentProductId = pathParts[pathParts.length - 1];

    if (!currentProductId || !Number.isInteger(Number(currentProductId))) {
        showMessage("Invalid product ID.", "error");
        return;
    }

    loadProductDetails();
});

async function loadProductDetails() {
    const token = localStorage.getItem("token");

    try {
        const response = await fetch(
            `/api/product/retrieve/${currentProductId}`,
            {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            }
        );

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Failed to load product.");
        }

        renderProduct(data.product);
        renderReviews(data.reviews || []);
        document.querySelectorAll(".comment-form").forEach(form => {
    form.addEventListener("submit", event => {
        event.preventDefault();

        const reviewId = Number(form.dataset.reviewId);
        createComment(event, reviewId, null);
    });
});
    } catch (error) {
        console.error(error);
        showMessage(error.message, "error");
        document.getElementById("productDetails").innerHTML =
            "<p>Unable to load product details.</p>";
    }
}


function renderProduct(product) {
    document.getElementById("productDetails").innerHTML = `
        <h1>${escapeHTML(product.name)}</h1>

        <p class="product-description">
            ${escapeHTML(product.description || "No description available.")}
        </p>

        <p><strong>Country:</strong> ${escapeHTML(product.country || "Not specified")}</p>
        <p><strong>Product Type:</strong> ${escapeHTML(product.productType || "Not specified")}</p>
        <p><strong>Stock:</strong> ${escapeHTML(String(product.stockQuantity ?? "Not specified"))}</p>

        <p class="product-price">
            $${Number(product.unitPrice || 0).toFixed(2)}
        </p>
    `;
}


function renderStars(rating) {
    const value = Math.max(0, Math.min(5, Number(rating) || 0));
    return "★".repeat(value) + "☆".repeat(5 - value);
}

function renderReviews(reviews) {
    const container = document.getElementById("reviewsContainer");

    if (!reviews.length) {
        container.innerHTML =
            '<p class="empty-message">No reviews yet. Be the first to review this product.</p>';
        return;
    }

    container.innerHTML = reviews.map(review => `
        <article class="review-card" id="review-${review.reviewId}">
            <div class="review-header">
                <span class="review-author">
                    ${escapeHTML(review.username || "User")}
                </span>

                <span class="review-date">
                    ${formatDate(review.createdAt)}
                </span>
            </div>

            <div class="review-rating" aria-label="${Number(review.rating)} out of 5 stars">
                ${renderStars(review.rating)}
            </div>

            <p class="review-text">
                ${escapeHTML(review.reviewText  || "")}
            </p>

            <section class="comments-section">
                <h4>Comments</h4>

                <div id="comments-${review.reviewId}">
                    ${renderComments(
    review.comments || [],
    review.reviewId,
    Number(review.memberId)
)}
                </div>

                ${Number(review.memberId) !== currentMemberId ? `
    <form class="comment-form"
        data-review-id="${review.reviewId}">
        <textarea name="commentText" rows="2"
            placeholder="Write a comment..." required></textarea>
        <button class="primary-btn" type="submit">Add Comment</button>
    </form>
` : ""}
            </section>
        </article>
    `).join("");
}


function buildCommentTree(comments) {
    const commentMap = new Map();
    const roots = [];

    comments.forEach(comment => {
        commentMap.set(Number(comment.commentId), {
            ...comment,
            children: []
        });
    });

    comments.forEach(comment => {
        const current = commentMap.get(Number(comment.commentId));
        const parentId = comment.parentCommentId;

        if (parentId !== null && parentId !== undefined &&
            commentMap.has(Number(parentId))) {
            commentMap.get(Number(parentId)).children.push(current);
        } else {
            roots.push(current);
        }
    });

    return roots;
}



function renderComments(comments, reviewId, reviewAuthorId, depth = 0) {
    const tree = depth === 0 ? buildCommentTree(comments) : comments;

    if (!tree.length && depth === 0) {
        return '<p class="empty-message">No comments yet.</p>';
    }

    return tree.map(comment => {
        const commentId = Number(comment.commentId);
        const authorId = Number(comment.memberId);
        const isOwner = currentMemberId === authorId;

        return `
            <div class="comment" style="margin-left: ${Math.min(depth * 18, 90)}px;">
                <div class="comment-meta">
                    <span class="comment-author">
                        ${escapeHTML(comment.username || "User")}
                    </span>
                    <span>${formatDate(comment.createdAt)}</span>
                </div>

                <p class="comment-text">
                    ${escapeHTML(comment.commentText || "")}
                </p>

                <div class="comment-actions">
                    ${(
    currentMemberId !== reviewAuthorId ||
    Number(comment.memberId) !== reviewAuthorId
) ? `
    <button type="button" class="secondary-btn"
        onclick="showReplyForm(${reviewId}, ${commentId})">
        Reply
    </button>
` : ""}

                    ${isOwner ? `
                        <button type="button" class="danger-btn"
                            onclick="deleteComment(${commentId}, ${reviewId})">
                            Delete
                        </button>
                    ` : ""}
                </div>

                <div id="reply-form-${commentId}"></div>

                ${comment.children && comment.children.length
                    ? renderComments(comment.children, reviewId, reviewAuthorId, depth + 1)
                    : ""}
            </div>
        `;
    }).join("");
}



function showReplyForm(reviewId, parentCommentId) {
    const container = document.getElementById(`reply-form-${parentCommentId}`);

    if (!container) return;

    container.innerHTML = `
        <form class="reply-form"
            data-review-id="${reviewId}"
            data-parent-comment-id="${parentCommentId}">
            <textarea name="commentText" rows="2"
                placeholder="Write a reply..." required></textarea>
            <button class="primary-btn" type="submit">Submit Reply</button>
        </form>
    `;

    const form = container.querySelector(".reply-form");

    form.addEventListener("submit", event => {
        event.preventDefault();

        const replyReviewId = Number(form.dataset.reviewId);
        const replyParentId = Number(form.dataset.parentCommentId);

        createComment(event, replyReviewId, replyParentId);
    });
}


async function createComment(event, reviewId, parentCommentId) {
    event.preventDefault();

    const form = event.target;
    const commentText = form.elements.commentText.value.trim();

    if (!commentText) {
        showMessage("Comment cannot be empty.", "error");
        return;
    }

    try {
        const response = await fetch("/api/comments/create", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${localStorage.getItem("token")}`
            },
            body: JSON.stringify({
                reviewId,
                parentCommentId,
                commentText
            })
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Failed to create comment.");
        }

        showMessage("Comment submitted successfully.", "success");
        await loadProductDetails();
    } catch (error) {
        console.error(error);
        showMessage(error.message, "error");
    }
}

async function deleteComment(commentId, reviewId) {
    if (!confirm("Are you sure you want to delete this comment?")) {
        return;
    }

    try {
        const response = await fetch(
            `/api/comments/delete/${commentId}`,
            {
                method: "DELETE",
                headers: {
                    Authorization: `Bearer ${localStorage.getItem("token")}`
                }
            }
        );

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Failed to delete comment.");
        }

        showMessage("Comment deleted successfully.", "success");
        await loadProductDetails();
    } catch (error) {
        console.error(error);
        showMessage(error.message, "error");
    }
}

function formatDate(value) {
    if (!value) return "Date unavailable";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return "Date unavailable";
    }

    return date.toLocaleString();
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


function showMessage(message, type) {
    let popup = document.getElementById("messagePopup");

    if (!popup) {
        popup = document.createElement("div");
        popup.id = "messagePopup";
        document.body.appendChild(popup);
    }

    if (popup.timeoutId) {
        clearTimeout(popup.timeoutId);
    }

    popup.textContent = message;

    Object.assign(popup.style, {
        position: "fixed",
        top: "20px",
        right: "20px",
        zIndex: "9999",
        padding: "14px 22px",
        borderRadius: "8px",
        color: "#ffffff",
        backgroundColor: type === "error" ? "#dc3545" : "#198754",
        boxShadow: "0 4px 12px rgba(0,0,0,0.2)",
        fontSize: "15px",
        maxWidth: "350px",
        opacity: "1",
        transition: "opacity 0.3s ease"
    });

    popup.timeoutId = setTimeout(() => {
        popup.style.opacity = "0";

        setTimeout(() => {
            popup.remove();
        }, 300);
    }, 4000);
}


function logout() {
    localStorage.clear();
    window.location.href = "/auth/login";
}
