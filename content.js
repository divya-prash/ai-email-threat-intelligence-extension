console.log("PhishLens content script loaded");

let lastSignature = null;

/* -----------------------------
   Utility: Send to Backend
------------------------------ */
function sendForAnalysis(emailData) {
  chrome.runtime.sendMessage(
    {
      action: "analyzeEmail",
      data: emailData,
    },
    (response) => {
      if (!response) return;

      if (response.success) {
        displayRiskBanner(response.data);
      } else {
        displayErrorBanner(response.error);
      }
    }
  );
}

/* -----------------------------
   Gmail Extraction
------------------------------ */
function extractGmailEmail() {
  const subjectEl = document.querySelector("h2.hP");
  const senderEl = document.querySelector(".gD[email]");
  const bodyEl = document.querySelector(".a3s.aiL");

  if (!subjectEl || !bodyEl) return null;

  const subject = subjectEl.innerText.trim();
  const sender = senderEl
    ? senderEl.getAttribute("email")
    : "unknown@gmail.com";
  const body = bodyEl.innerText.trim();

  if (!subject || !body) return null;

  const signature = `gmail-${sender}-${subject}`;

  if (signature === lastSignature) return null;
  lastSignature = signature;

  return { subject, sender, body };
}

/* -----------------------------
   Yopmail Extraction
------------------------------ */
function observeYopmail() {
  const iframe = document.querySelector("iframe#ifmail");
  if (!iframe) return;

  iframe.addEventListener("load", () => {
    const doc = iframe.contentDocument;
    if (!doc) return;

    const observer = new MutationObserver(() => {
      const subjectEl = doc.querySelector("div.mh h3");
      const bodyEl = doc.querySelector("#mail");

      if (!subjectEl || !bodyEl) return;

      const subject = subjectEl.innerText.trim();
      const sender = "unknown@yopmail.com";
      const body = bodyEl.innerText.trim();

      const signature = `yopmail-${subject}`;

      if (signature === lastSignature) return;
      lastSignature = signature;

      sendForAnalysis({ subject, sender, body });
    });

    observer.observe(doc.body, {
      childList: true,
      subtree: true,
    });
  });
}

/* -----------------------------
   Observer Logic
------------------------------ */
function observeEmails() {
  const observer = new MutationObserver(() => {
    let emailData = null;

    if (window.location.hostname.includes("mail.google.com")) {
      emailData = extractGmailEmail();
    }

    if (window.location.hostname.includes("yopmail.com")) {
      emailData = extractYopmailEmail();
    }

    if (emailData) {
      console.log("Email detected:", emailData);
      sendForAnalysis(emailData);
    }
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true,
  });
}

// Start observing when content script loads
observeEmails();

/* -----------------------------
   UI Banner
------------------------------ */
function displayRiskBanner(analysis) {
  const existing = document.getElementById("phishlens-banner");
  if (existing) existing.remove();

  const { risk_score, classification, spam_score, phishing_score } = analysis;

  let bgColor = "#10b981";
  let icon = "🟢";

  if (classification === "Suspicious") {
    bgColor = "#f59e0b";
    icon = "🟡";
  }

  if (classification === "High Risk") {
    bgColor = "#ef4444";
    icon = "🔴";
  }

  const banner = document.createElement("div");
  banner.id = "phishlens-banner";
  banner.innerHTML = `
    <div style="
      background:${bgColor};
      color:white;
      padding:12px 16px;
      margin:12px 0;
      border-radius:6px;
      font-family:Segoe UI, sans-serif;
      box-shadow:0 2px 8px rgba(0,0,0,0.15);
      z-index:10000;
    ">
      <div style="font-weight:600; font-size:14px; margin-bottom:6px;">
        ${icon} ${classification.toUpperCase()} - Email Threat Analysis
      </div>
      <div style="font-size:13px;">
        Risk: ${(risk_score * 100).toFixed(1)}% |
        Phishing: ${(phishing_score * 100).toFixed(1)}% |
        Spam: ${(spam_score * 100).toFixed(1)}%
      </div>
    </div>
  `;

  insertBanner(banner);
}

function displayErrorBanner(error) {
  const existing = document.getElementById("phishlens-banner");
  if (existing) existing.remove();

  const banner = document.createElement("div");
  banner.id = "phishlens-banner";
  banner.innerHTML = `
    <div style="
      background:#6b7280;
      color:white;
      padding:10px;
      border-radius:6px;
      margin:10px 0;
    ">
      ⚠️ ${error}
    </div>
  `;

  insertBanner(banner);
}

/* -----------------------------
   Smart Banner Placement
------------------------------ */
function insertBanner(banner) {
  // Gmail
  const gmailAnchor = document.querySelector("h2.hP");
  if (gmailAnchor) {
    gmailAnchor.parentElement.insertAdjacentElement("afterend", banner);
    return;
  }

  // Yopmail
  const iframe = document.querySelector("iframe#ifmail");
  if (iframe && iframe.contentDocument) {
    const doc = iframe.contentDocument;
    const header = doc.querySelector("div.mh");

    if (header) {
      header.insertAdjacentElement("afterend", banner);
    }
  }
}