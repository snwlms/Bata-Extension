/**
 * BATA INVOICE HARVESTER - CONTENT SCRIPT
 */

const url = window.location.href;
if (url.includes("onWayGoods.htm")) {
    runSurveillanceMode();
} else if (url.includes("receivedNote.htm")) {
    runHarvestMode();
}

function getStoreId() {
    const table = document.querySelector("table.tbl_no_brdr");
    if (table) {
        const tds = table.querySelectorAll("td");
        const welcomeText = tds[1]?.innerText || "";
        const match = welcomeText.match(/SM\d+/);
        return match ? match[0] : "UNKNOWN";
    }
    return "UNKNOWN";
}

// --- STAGE 1: SURVEILLANCE ---
async function runSurveillanceMode() {
    const table = document.querySelector(".tbl_with_brdr");
    const storeId = getStoreId();
    if (!table || storeId === "UNKNOWN") return;

    // Ask background script to fetch existing invoices
    chrome.runtime.sendMessage({ type: "FETCH_GET", storeId: storeId }, (existingInvoices) => {
        if (!existingInvoices || existingInvoices.error) return;

        const rows = Array.from(table.querySelectorAll("tbody tr")).slice(1);
        rows.forEach(row => {
            const invoiceNo = row.cells[1]?.innerText.trim();
            if (invoiceNo && !existingInvoices.includes(invoiceNo)) {
                row.style.backgroundColor = "#d4edda";
                row.style.borderLeft = "6px solid #28a745";
            }
        });
    });
}

// --- STAGE 2: HARVESTING ---
function runHarvestMode() {
    setTimeout(() => {
        const target = document.querySelector(".btnpnl"); // TARGETING BUTTON PANEL
        if (!target || document.getElementById("bata-sync-btn")) return;

        const container = document.createElement("div");
        container.style = "margin: 20px 0; text-align: center; border-top: 2px dashed #ccc; padding-top: 20px;";

        const btn = document.createElement("button");
        btn.id = "bata-sync-btn";
        btn.innerHTML = "🚀 SYNC TO GOOGLE SHEETS";
        btn.style = "width: 80%; padding: 15px; background: #d32f2f; color: white; border: none; border-radius: 4px; font-weight: bold; cursor: pointer; font-size: 16px; box-shadow: 0 4px 10px rgba(0,0,0,0.2);";
        
        container.appendChild(btn);
        target.parentNode.insertBefore(container, target.nextSibling); // INJECT AFTER BTNPNL

        btn.onclick = () => {
            const storeId = getStoreId();
            const payload = scrapeTo2DArray(storeId);
            if (!payload) return;

            btn.innerText = "⏳ SYNCING...";
            btn.disabled = true;

            // Ask background script to POST data (Bypasses CSP)
            chrome.runtime.sendMessage({ type: "FETCH_POST", payload: payload }, (response) => {
                btn.innerText = "✅ SUCCESS: SYNCED TO " + storeId;
                btn.style.background = "#2e7d32";
            });
        };
    }, 1000);
}

/**
 * HELPER: Converts DD/MM/YYYY to DD-MMM-YY
 */
function formatBataDate(dateStr) {
    if (!dateStr || !dateStr.includes("/")) return dateStr;
    
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const parts = dateStr.split("/"); // [DD, MM, YYYY]
    
    if (parts.length !== 3) return dateStr;

    const day = parts[0];
    const monthIndex = parseInt(parts[1], 10) - 1;
    const yearShort = parts[2].slice(-2); // Gets last two digits of YYYY

    return `${day}-${months[monthIndex]}-${yearShort}`;
}

/**
 * THE 2D ARRAY SCRAPER (With Date Formatting)
 */
function scrapeTo2DArray(storeId) {
    const headerTable = document.getElementById("invoiceTable");
    const articleRows = document.querySelectorAll(".tbl_with_brdr tr.tblRowB");
    if (!headerTable || articleRows.length === 0) return null;

    // Scrape and Format Dates immediately
    const invoiceNo = headerTable.rows[0].cells[1]?.innerText.trim() || "";
    const rawCnDate = headerTable.rows[0].cells[5]?.innerText.trim() || "";
    const rawDispatchDate = headerTable.rows[2].cells[3]?.innerText.trim() || "";

    const cleanCnDate = formatBataDate(rawCnDate);
    const cleanDispatchDate = formatBataDate(rawDispatchDate);

    const masterArray = Array.from(articleRows).map(row => [
        invoiceNo, 
        cleanCnDate,        // Col B: Formatted CN Date
        cleanDispatchDate,  // Col C: Formatted Dispatch Date
        row.cells[0]?.innerText.trim(), 
        row.cells[1]?.innerText.trim(), 
        row.cells[2]?.innerText.trim(),
        row.cells[3]?.innerText.trim(), 
        row.cells[4]?.innerText.trim(), 
        row.cells[5]?.innerText.trim(),
        row.cells[6]?.innerText.trim(), 
        "PENDING"
    ]);

    return { storeId: storeId, invoiceNo: invoiceNo, data: masterArray };
}