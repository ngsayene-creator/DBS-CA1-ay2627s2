
document.addEventListener("DOMContentLoaded", () => {
    const token = localStorage.getItem("token");
    const role = localStorage.getItem("role");

    // Only administrators can access this dashboard
    if (!token || parseInt(role) !== 1) {
        window.location.href = "/auth/login";
        return;
    }

    const username = localStorage.getItem("username") || "Admin";
    document.getElementById("navUsername").textContent = username;

 // Leave dates empty initially so all available records are shown
document.getElementById("startDate").value = "";
document.getElementById("endDate").value = "";

    // Load dashboard data when the page opens
    loadSummary();
});

function formatDate(date) {
    return date.toISOString().split("T")[0];
}

// Get a property whether the API returns camelCase or snake_case
function getValue(row, camelCase, snakeCase) {
    return row[camelCase] ?? row[snakeCase];
}

// =============================================================
// LOAD SALES ORDER SUMMARY
// =============================================================
async function loadSummary() {
    const token = localStorage.getItem("token");
    const message = document.getElementById("message");

    try {
        const params = new URLSearchParams();

        const status = document.getElementById("statusFilter").value;
        const memberId = document.getElementById("memberFilter").value.trim();
        const startDate = document.getElementById("startDate").value;
        const endDate = document.getElementById("endDate").value;
        const sortBy = document.getElementById("sortBy").value;
        const sortOrder = document.getElementById("sortOrder").value;
        const productType = document.getElementById("productCategory").value;
        const gender = document.getElementById("genderFilter").value;

        if (status) params.append("status", status);
        if (memberId) params.append("memberId", memberId);

        // Include the entire end date, not just midnight
        if (startDate) {
            params.append("startDate", `${startDate}T00:00:00`);
        }

        if (endDate) {
            params.append("endDate", `${endDate}T23:59:59`);
        }

        if (sortBy) params.append("sortBy", sortBy);
        if (sortOrder) params.append("sortOrder", sortOrder);
        if (productType) params.append("productType", productType);
        if (gender) params.append("gender", gender);

        message.className = "message hidden";

        const response = await fetch(
            `/api/admin/dashboard/salesOrderSummary?${params.toString()}`,
            {
                method: "GET",
                headers: {
                    Authorization: `Bearer ${token}`
                }
            }
        );

        const result = await response.json();

        if (!response.ok || !result.success) {
            throw new Error(result.message || "Failed to retrieve sales order summary.");
        }

        renderTable(result.data);
        updateStatCards(result.data);

        message.className = "message hidden";

    } catch (error) {
        console.error("Dashboard error:", error);

        clearTable();

        showMessage(
            message,
            error.message || "Unable to load sales order summary.",
            "error"
        );
    }
}

// =============================================================
// RENDER TABLE
// =============================================================
function renderTable(rows) {
    const tbody = document.getElementById("summaryTableBody");
    const countEl = document.getElementById("resultCount");

    if (!rows || rows.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="10" class="table-placeholder">
                    No sales orders found for the selected filters.
                </td>
            </tr>
        `;

        countEl.textContent = "0 results";
        return;
    }

    countEl.textContent = `${rows.length} results`;

    tbody.innerHTML = rows.map(row => {
        const orderId = getValue(row, "orderId", "order_id");
        const orderDate = getValue(row, "orderDatetime", "order_datetime");
        const username = getValue(row, "username", "username");
        const gender = getValue(row, "gender", "gender");
        const productNames = getValue(row, "productNames", "product_names");
        const productTypes = getValue(row, "productTypes", "product_types");
        const quantity = getValue(row, "totalQuantity", "total_quantity");
        const unitPrice = getValue(row, "averageUnitPrice", "average_unit_price");
        const totalAmount = getValue(row, "totalAmount", "total_amount");
        const status = getValue(row, "status", "status");

        const formattedDate = orderDate
            ? new Date(orderDate).toLocaleString()
            : "-";

        return `
            <tr>
                <td>${escapeHTML(orderId)}</td>
                <td>${escapeHTML(formattedDate)}</td>
                <td>${escapeHTML(username)}</td>
                <td>${escapeHTML(gender || "-")}</td>
                <td>${escapeHTML(productNames || "-")}</td>
                <td>${escapeHTML(productTypes || "-")}</td>
                <td>${Number(quantity || 0)}</td>
                <td>$${Number(unitPrice || 0).toFixed(2)}</td>
                <td>$${Number(totalAmount || 0).toFixed(2)}</td>
                <td>${escapeHTML(status)}</td>
            </tr>
        `;
    }).join("");
}

// =============================================================
// UPDATE STATISTIC CARDS
// =============================================================
function updateStatCards(rows) {
    const totalOrders = rows.length;

    const totalRevenue = rows.reduce((sum, row) => {
        const status = String(getValue(row, "status", "status") || "").toUpperCase();
        const amount = Number(getValue(row, "totalAmount", "total_amount") || 0);

        return status === "COMPLETED" ? sum + amount : sum;
    }, 0);

    const customers = new Set(
        rows.map(row => getValue(row, "memberId", "member_id"))
    );

    const completedOrders = rows.filter(row =>
        String(getValue(row, "status", "status") || "").toUpperCase() === "COMPLETED"
    );

    const averageOrderValue = completedOrders.length > 0
        ? totalRevenue / completedOrders.length
        : 0;

    document.getElementById("statTotalOrders").textContent = totalOrders;
    document.getElementById("statTotalRevenue").textContent =
        `$${totalRevenue.toFixed(2)}`;
    document.getElementById("statTotalCustomers").textContent = customers.size;
    document.getElementById("statAvgOrder").textContent =
        `$${averageOrderValue.toFixed(2)}`;
}

// =============================================================
// CLEAR TABLE
// =============================================================
function clearTable() {
    const tbody = document.getElementById("summaryTableBody");
    const countEl = document.getElementById("resultCount");

    countEl.textContent = "No data loaded";

    tbody.innerHTML = `
        <tr>
            <td colspan="10" class="table-placeholder">
                No data available.
            </td>
        </tr>
    `;

    [
        "statTotalOrders",
        "statTotalRevenue",
        "statTotalCustomers",
        "statAvgOrder"
    ].forEach(id => {
        document.getElementById(id).textContent = "–";
    });
}

// =============================================================
// RESET FILTERS
// =============================================================
function resetFilters() {
    document.getElementById("startDate").value = "";
document.getElementById("endDate").value = "";

    document.getElementById("productCategory").value = "";
    document.getElementById("sortBy").value = "order_datetime";
    document.getElementById("sortOrder").value = "DESC";
    document.getElementById("genderFilter").value = "";
    document.getElementById("statusFilter").value = "";
    document.getElementById("memberFilter").value = "";

    document.getElementById("message").className = "message hidden";

    loadSummary();
}

// =============================================================
// EXPORT TABLE AS CSV
// =============================================================
function exportCSV() {
    const table = document.getElementById("summaryTable");

    if (!table) {
        alert("Table not found.");
        return;
    }

    const rows = Array.from(table.querySelectorAll("tr"));

    const csv = rows.map(row => {
        const cells = Array.from(row.querySelectorAll("th, td"));

        return cells.map(cell => {
            const value = cell.innerText.replace(/"/g, '""');
            return `"${value}"`;
        }).join(",");
    }).join("\n");

    const blob = new Blob(
        ["\uFEFF" + csv],
        { type: "text/csv;charset=utf-8;" }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "sales_order_summary.csv";
    link.click();

    URL.revokeObjectURL(url);
}

// =============================================================
// HELPER FUNCTIONS
// =============================================================
function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => {
        const entities = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        };

        return entities[character];
    });
}

function showMessage(el, msg, type) {
    el.textContent = msg;
    el.className = `message ${type}`;
}

function logout() {
    localStorage.clear();
    window.location.href = "/auth/login";
}
