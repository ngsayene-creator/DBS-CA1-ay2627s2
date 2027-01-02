
const express = require("express");
const router = express.Router();

const reviewController = require("../controllers/reviewController");
const { verifyToken } = require("../middleware/auth");

// All review routes require login
router.use(verifyToken);

// Create a review
router.post("/create", reviewController.createReview);

// Retrieve the logged-in member's reviews
router.get("/mine", reviewController.getReviews);

// Retrieve reviews for a specific product
router.get("/product/:productId", reviewController.getProductReviews);

// Update a review
router.put("/update/:reviewId", reviewController.updateReview);

// Delete a review
router.delete("/delete/:reviewId", reviewController.deleteReview);

module.exports = router;
