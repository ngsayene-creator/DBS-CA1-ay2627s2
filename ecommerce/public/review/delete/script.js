document.addEventListener("DOMContentLoaded", () => {
    const token = localStorage.getItem("token");

    if (!token) {
        window.location.href = "/auth/login";
        return;
    }

    document.getElementById("navUsername").textContent =
        localStorage.getItem("username") || "User";

    document.getElementById("logoutBtn").addEventListener("click", logout);

    const reviewId = Number(
        new URLSearchParams(window.location.search).get("id")
    );

    if (!Number.isInteger(reviewId) || reviewId <= 0) {
        showMessage("Invalid review ID.", "error");
        document.getElementById("productName").textContent =
            "Unable to load review.";
        return;
    }

    loadReview(reviewId);
});

async function loadReview(reviewId) {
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
        const review = reviews.find(
            item => Number(item.reviewId) === reviewId
        );

        if (!review) {
            throw new Error("Review not found or you are not authorised to delete it.");
        }

        document.getElementById("productName").textContent =
            review.productName || "Product";

        document.getElementById("rating").textContent =
            `${review.rating} out of 5 stars`;

        document.getElementById("reviewText").textContent =
            review.reviewText || "";

        document.getElementById("deleteButton").disabled = false;

        document.getElementById("deleteButton").addEventListener(
            "click",
            () => deleteReview(reviewId)
        );

    } catch (error) {
        showMessage(error.message, "error");
        document.getElementById("productName").textContent =
            "Unable to load review.";
    }
}

async function deleteReview(reviewId) {
    const deleteButton = document.getElementById("deleteButton");
    deleteButton.disabled = true;

    try {
        const response = await fetch(`/api/reviews/delete/${reviewId}`, {
            method: "DELETE",
            headers: {
                Authorization: `Bearer ${localStorage.getItem("token")}`
            }
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Failed to delete review.");
        }

        showMessage("Review deleted successfully.", "success");

        setTimeout(() => {
            window.location.href = "/review/retrieve/all";
        }, 1200);

    } catch (error) {
        showMessage(error.message, "error");
        deleteButton.disabled = false;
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