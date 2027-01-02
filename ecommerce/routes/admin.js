const express = require("express");
const router = express.Router();

const adminController = require("../controllers/adminController");
const { verifyToken, verifyAdmin } = require("../middleware/auth");

// Admin-only sales order summary
router.get(
    "/dashboard/salesOrderSummary",
    verifyToken,
    verifyAdmin,
    adminController.getSaleOrderSummary
);

module.exports = router;