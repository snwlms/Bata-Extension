/**
 * BATA INVOICE HARVESTER - BACKGROUND SCRIPT
 * Bypasses Content Security Policy (CSP) to talk to Google Sheets
 */

const SCRIPT_URL = "https://script.google.com/macros/s/AKfycbxks1DS8GOH6YVsfwmcnea3yBoFfo9fB4TQjrHSEJi2Zp4fhYOq2qW6mQO-k8VFBaY/exec";

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.type === "FETCH_GET") {
        fetch(`${SCRIPT_URL}?storeId=${request.storeId}`)
            .then(res => res.json())
            .then(data => sendResponse(data))
            .catch(err => sendResponse({ error: err }));
        return true; // Keeps channel open for async
    }

    if (request.type === "FETCH_POST") {
        fetch(SCRIPT_URL, {
            method: "POST",
            body: JSON.stringify(request.payload)
        })
        .then(res => res.text()) // <--- Transform the response stream into readable text
        .then(text => {
            console.log("Background: Google Response Text:", text);
            
            if (text === "Duplicate") {
                chrome.notifications.create({
                    type: "basic",
                    iconUrl: "icons/icon128.png",
                    title: "Already Synced",
                    message: `Invoice ${request.payload.invoiceNo} has already been synced to the sheet!`
                });
                sendResponse({ success: false, reason: "duplicate" });
            } else {
                chrome.notifications.create({
                    type: "basic",
                    iconUrl: "icons/icon128.png",
                    title: "Bata Sync Success",
                    message: `Invoice ${request.payload.invoiceNo} is now in your Sheet.`
                });
                sendResponse({ success: true });
            }
        })
        .catch(err => {
            console.error("Background Fetch Error:", err);
            sendResponse({ success: false, error: err.message });
        });
        return true;
    }
});