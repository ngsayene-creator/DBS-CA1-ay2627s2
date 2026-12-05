
const express = require("express");
const router = express.Router();

const commentController = require("../controllers/commentController");
const { verifyToken } = require("../middleware/auth");

// All comment routes require login
router.use(verifyToken);

// Create a comment or reply
router.post("/create", commentController.createComment);

// Retrieve comments for a review
router.get("/review/:reviewId", commentController.getComments);

// Delete a comment
router.delete("/delete/:commentId", commentController.deleteComment);

module.exports = router;
