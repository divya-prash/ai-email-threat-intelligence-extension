// Background Service Worker - Handles API calls

const API_BASE_URL = "http://127.0.0.1:8000";

// Listen for messages from content script
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === "analyzeEmail") {
    analyzeEmail(request.data, sendResponse);
    return true; // Keep channel open for async response
  }
});

async function analyzeEmail(emailData, sendResponse) {
  try {
    // Get JWT token from storage
    const { token } = await chrome.storage.local.get("token");

    if (!token) {
      sendResponse({
        success: false,
        error: "Not authenticated. Please login in the extension popup.",
      });
      return;
    }

    // Call backend API
    const response = await fetch(`${API_BASE_URL}/analyze-email`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        subject: emailData.subject,
        body: emailData.body,
        sender: emailData.sender,
      }),
    });

    if (!response.ok) {
      sendResponse({
        success: false,
        error: `API Error: ${response.status}`,
      });
      return;
    }

    const result = await response.json();
    sendResponse({
      success: true,
      data: result,
    });
  } catch (error) {
    sendResponse({
      success: false,
      error: error.message,
    });
  }
}
