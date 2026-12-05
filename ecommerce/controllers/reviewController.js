
const reviewModel = require("../models/reviewModel");

// Create review
const createReview = async (req, res) => {
    try {
        const { productId, rating, reviewText } = req.body;
        const memberId = req.user.id;

        const review = await reviewModel.createReview(
            memberId,
            productId,
            rating,
            reviewText
        );

        res.status(201).json({
            success: true,
            message: "Review created successfully.",
            reviewId: review.reviewId
        });
    } catch (err) {
        console.error(err);
        res.status(400).json({
            success: false,
            message: err.message
        });
    }
};

// Retrieve reviews written by the logged-in member
const getReviews = async (req, res) => {
    try {
        const memberId = req.user.id;
        const reviews = await reviewModel.getReviews(memberId);

        res.json({
            success: true,
            reviews
        });
    } catch (err) {
        console.error(err);
        res.status(500).json({
            success: false,
            message: "Unable to retrieve reviews."
        });
    }
};

// Retrieve all reviews for a specific product
const getProductReviews = async (req, res) => {
    try {
        const { productId } = req.params;

        const reviews = await reviewModel.getProductReviews(productId);

        res.json({
            success: true,
            reviews
        });
    } catch (err) {
        console.error(err);
        res.status(400).json({
            success: false,
            message: err.message
        });
    }
};


// Update review
const updateReview = async (req, res) => {
    try {
        const { reviewId } = req.params;
        const { rating, reviewText } = req.body;
        const memberId = req.user.id;

        await reviewModel.updateReview(
            reviewId,
            memberId,
            rating,
            reviewText
        );

        res.json({
            success: true,
            message: "Review updated successfully."
        });
    } catch (err) {
        console.error(err);
        res.status(400).json({
            success: false,
            message: err.message
        });
    }
};

// Delete review
const deleteReview = async (req, res) => {
    try {
        const { reviewId } = req.params;
        const memberId = req.user.id;

        await reviewModel.deleteReview(reviewId, memberId);

        res.json({
            success: true,
            message: "Review deleted successfully."
        });
    } catch (err) {
        console.error(err);
        res.status(400).json({
            success: false,
            message: err.message
        });
    }
};



module.exports = {
    createReview,
    getReviews,
    getProductReviews,
    updateReview,
    deleteReview
};
