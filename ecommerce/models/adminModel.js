
const { query } = require("../config/database");

const getSaleOrderSummary = async (
    status,
    memberId,
    startDate,
    endDate,
    sortBy,
    sortOrder,
    productType,
    gender,
    ageGroup
) => {
    const result = await query(
        `SELECT * FROM get_sale_order_summary($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [
            status || null,
            memberId || null,
            startDate || null,
            endDate || null,
            sortBy || "order_datetime",
            sortOrder || "DESC",
            productType || null,
            gender || null,
            ageGroup || null
        ]
    );

    const statsResult = await query(
        `SELECT * FROM get_sale_order_dashboard_stats($1, $2, $3, $4, $5, $6, $7)`,
        [
            status || null,
            memberId || null,
            startDate || null,
            endDate || null,
            productType || null,
            gender || null,
            ageGroup || null
        ]
    );

    return {
        rows: result.rows,
        stats: statsResult.rows[0]
    };
};

module.exports = { getSaleOrderSummary };
