document.addEventListener("DOMContentLoaded", () => {
    const token = localStorage.getItem("token");

    if (!token) {
        window.location.href = "/auth/login";
        return;
    }

    document.getElementById("navUsername").textContent =
        localStorage.getItem("username") || "User";

    document.getElementById("logoutBtn").addEventListener("click", logout);
    document.getElementById("updateReviewForm").addEventListener("submit", saveReview);

    const reviewId = Number(
        new URLSearchParams(window.location.search).get("id")
    );

    if (!Number.isInteger(reviewId) || reviewId <= 0) {
        showMessage("Invalid review ID.", "error");
        document.getElementById("productName").textContent =
            "Unable to load review.";
        document.getElementById("saveButton").disabled = true;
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
            throw new Error("Review not found or you are not authorised to edit it.");
        }

        document.getElementById("productName").textContent =
            `Product: ${review.productName || "Product"}`;

        document.getElementById("rating").value = review.rating;
        document.getElementById("reviewText").value = review.reviewText || "";

    } catch (error) {
        showMessage(error.message, "error");
        document.getElementById("productName").textContent =
            "Unable to load review.";
        document.getElementById("saveButton").disabled = true;
    }
}

async function saveReview(event) {
    event.preventDefault();

    const reviewId = Number(
        new URLSearchParams(window.location.search).get("id")
    );

    const rating = Number(document.getElementById("rating").value);
    const reviewText = document.getElementById("reviewText").value.trim();
    const saveButton = document.getElementById("saveButton");

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
        showMessage("Please select a rating between 1 and 5.", "error");
        return;
    }

    if (!reviewText) {
        showMessage("Please enter your review.", "error");
        return;
    }

    saveButton.disabled = true;

    try {
        const response = await fetch(`/api/reviews/update/${reviewId}`, {
            method: "PUT",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${localStorage.getItem("token")}`
            },
            body: JSON.stringify({
                rating,
                reviewText
            })
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Failed to update review.");
        }

        showMessage("Review updated successfully.", "success");

        setTimeout(() => {
            window.location.href = "/review/retrieve/all";
        }, 1200);

    } catch (error) {
        showMessage(error.message, "error");
        saveButton.disabled = false;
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