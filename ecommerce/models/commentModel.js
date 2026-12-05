
const { query } = require("../config/database");

// Create a comment or reply
const createComment = async (reviewId, memberId, parentCommentId, commentText) => {
    const result = await query(
        "SELECT create_comment($1, $2, $3, $4) AS comment_id",
        [reviewId, memberId, parentCommentId, commentText]
    );

    return result.rows[0];
};

// Retrieve all comments and nested replies for a review
const getComments = async (reviewId) => {
    const result = await query(
        "SELECT * FROM get_comments($1)",
        [reviewId]
    );

    return result.rows;
};

// Delete a comment
const deleteComment = async (commentId, memberId) => {
    await query(
        "SELECT delete_comment($1, $2)",
        [commentId, memberId]
    );
};

module.exports = {
    createComment,
    getComments,
    deleteComment
};
