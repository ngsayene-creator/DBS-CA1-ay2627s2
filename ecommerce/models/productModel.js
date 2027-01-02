
const { query } = require("../config/database");
const commentModel = require("./commentModel");

const getAllProducts = async () => {
    const result = await query(
        "SELECT * FROM public.product ORDER BY id"
    );
    return result.rows;
};

const getProductById = async (id) => {
    const result = await query(
        "SELECT * FROM public.product WHERE id = $1",
        [id]
    );
    return result.rows[0];
};

const getProductWithReviews = async (id) => {
    const product = await query(
        "SELECT * FROM public.product WHERE id = $1",
        [id]
    );

    if (!product.rows[0]) {
        return {
            product: null,
            reviews: []
        };
    }

    const reviews = await query(
        "SELECT * FROM get_product_reviews($1)",
        [id]
    );

    const reviewsWithComments = await Promise.all(
        reviews.rows.map(async (review) => {
            const comments = await commentModel.getComments(
                review.reviewId
            );

            return {
                ...review,
                comments
            };
        })
    );

    return {
        product: product.rows[0],
        reviews: reviewsWithComments
    };
};

module.exports = {
    getAllProducts,
    getProductById,
    getProductWithReviews
};
