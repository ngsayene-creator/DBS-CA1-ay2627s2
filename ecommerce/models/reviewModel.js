
const { query } = require("../config/database");

// Create a review using the PostgreSQL function
const createReview = async (memberId, productId, rating, reviewText) => {
    const result = await query(
        "SELECT create_review($1, $2, $3, $4) AS review_id",
        [memberId, productId, rating, reviewText]
    );

    return result.rows[0];
};

// Retrieve reviews written by a member
const getReviews = async (memberId) => {
    const result = await query(
        "SELECT * FROM get_reviews($1)",
        [memberId]
    );

    return result.rows;
};

// Update an existing review
const updateReview = async (reviewId, memberId, rating, reviewText) => {
    await query(
        "SELECT update_review($1, $2, $3, $4)",
        [reviewId, memberId, rating, reviewText]
    );
};

// Delete an existing review
const deleteReview = async (reviewId, memberId) => {
    await query(
        "SELECT delete_review($1, $2)",
        [reviewId, memberId]
    );
};

module.exports = {
    createReview,
    getReviews,
    updateReview,
    deleteReview
};
