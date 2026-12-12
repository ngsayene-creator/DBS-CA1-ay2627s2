
const { query } = require("../config/database");

const getSaleOrderSummary = async (
    status,
    memberId,
    startDate,
    endDate,
    sortBy,
    sortOrder,
    productType,
    gender
) => {
    const result = await query(
        `SELECT * FROM get_sale_order_summary($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
            status || null,
            memberId || null,
            startDate || null,
            endDate || null,
            sortBy || "order_datetime",
            sortOrder || "DESC",
            productType || null,
            gender || null
        ]
    );

    return result.rows;
};

module.exports = {
    getSaleOrderSummary
};
