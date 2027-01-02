
const adminModel = require("../models/adminModel");

const getSaleOrderSummary = async (req, res) => {
    try {
        const {
            status,
            memberId,
            startDate,
            endDate,
            sortBy,
            sortOrder,
            productType,
            gender,
            ageGroup
        } = req.query;

        const result = await adminModel.getSaleOrderSummary(
            status,
            memberId ? Number(memberId) : null,
            startDate,
            endDate,
            sortBy,
            sortOrder,
            productType,
            gender,
            ageGroup
        );

        return res.status(200).json({
            success: true,
            data: result.rows,
            stats: result.stats
        });
    } catch (err) {
        console.error("Error retrieving sales order summary:", err.message);

        return res.status(400).json({
            success: false,
            message: err.message
        });
    }
};

module.exports = {
    getSaleOrderSummary
};
