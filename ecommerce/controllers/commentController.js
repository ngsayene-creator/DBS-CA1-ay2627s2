
const commentModel = require("../models/commentModel");

// Create a comment or reply
const createComment = async (req, res) => {
    try {
        const { reviewId, parentCommentId, commentText } = req.body;
        const memberId = req.user.id;

        const comment = await commentModel.createComment(
            reviewId,
            memberId,
            parentCommentId ?? null,
            commentText
        );

        res.status(201).json({
            success: true,
            message: "Comment created successfully.",
            commentId: comment.commentId
        });
    } catch (err) {
        console.error(err);
        res.status(400).json({
            success: false,
            message: err.message
        });
    }
};

// Retrieve comments for a review
const getComments = async (req, res) => {
    try {
        const { reviewId } = req.params;

        const comments = await commentModel.getComments(reviewId);

        res.json({
            success: true,
            comments
        });
    } catch (err) {
        console.error(err);
        res.status(400).json({
            success: false,
            message: err.message
        });
    }
};

// Delete a comment
const deleteComment = async (req, res) => {
    try {
        const { commentId } = req.params;
        const memberId = req.user.id;

        await commentModel.deleteComment(commentId, memberId);

        res.json({
            success: true,
            message: "Comment deleted successfully."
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
    createComment,
    getComments,
    deleteComment
};
