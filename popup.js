const API_BASE_URL = "http://127.0.0.1:8000";

// DOM Elements
const authSection = document.getElementById("auth-section");
const dashboardSection = document.getElementById("dashboard-section");
const errorMessage = document.getElementById("error-message");

const usernameInput = document.getElementById("username");
const passwordInput = document.getElementById("password");
const loginBtn = document.getElementById("login-btn");

const registerUsernameInput = document.getElementById("register-username");
const registerEmailInput = document.getElementById("register-email");
const registerPasswordInput = document.getElementById("register-password");
const registerBtn = document.getElementById("register-btn");

const logoutBtn = document.getElementById("logout-btn");
const userNameDisplay = document.getElementById("user-name");
const refreshStatsBtn = document.getElementById("refresh-stats");

// Toggle between login and register
document.getElementById("toggle-register").addEventListener("click", (e) => {
  e.preventDefault();
  document.querySelectorAll(".input-field").forEach((el) => {
    el.classList.toggle("hidden");
  });
  loginBtn.classList.toggle("hidden");
  registerBtn.classList.toggle("hidden");
  document.getElementById("login-text").classList.toggle("hidden");
  document
    .getElementById("toggle-register")
    .parentElement.classList.toggle("hidden");
});

document.getElementById("toggle-login").addEventListener("click", (e) => {
  e.preventDefault();
  document.querySelectorAll(".input-field").forEach((el) => {
    el.classList.toggle("hidden");
  });
  loginBtn.classList.toggle("hidden");
  registerBtn.classList.toggle("hidden");
  document.getElementById("login-text").classList.toggle("hidden");
  document
    .getElementById("toggle-register")
    .parentElement.classList.toggle("hidden");
});

passwordInput.addEventListener("keypress", (e) => {
  if (e.key === "Enter") {
    loginBtn.click();
  }
});

// Login function
loginBtn.addEventListener("click", async () => {
  const username = usernameInput.value.trim();
  const password = passwordInput.value.trim();

  if (!username || !password) {
    showError("Please enter username and password");
    return;
  }

  try {
    const response = await fetch(`${API_BASE_URL}/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        username: username,
        password: password,
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      showError(data.detail || "Login failed");
      return;
    }

    // Before saving token and proceeding, ask for user consent
    const token = data.access_token;
    showConsentModal().then(async (consented) => {
      if (consented) {
        await chrome.storage.local.set({
          token: token,
          username: username,
          consent: true,
        });
        showDashboard(username);
      } else {
        // User cancelled: do nothing (no token saved, no backend calls)
        showError("Consent required to enable email processing");
      }
    });
  } catch (error) {
    showError(`Error: ${error.message}`);
  }
});

// Register function
registerBtn.addEventListener("click", async () => {
  const username = registerUsernameInput.value.trim();
  const email = registerEmailInput.value.trim();
  const password = registerPasswordInput.value.trim();

  if (!username || !email || !password) {
    showError("Please fill all fields");
    return;
  }

  try {
    const response = await fetch(`${API_BASE_URL}/register`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ username, email, password }),
    });

    const data = await response.json();

    if (!response.ok) {
      showError(data.detail || "Registration failed");
      return;
    }

    showError("Registration successful! Please login.", true);

    // Clear fields and switch to login
    registerUsernameInput.value = "";
    registerEmailInput.value = "";
    registerPasswordInput.value = "";

    // Switch back to login view
    document.getElementById("toggle-login").click();
  } catch (error) {
    showError(`Error: ${error.message}`);
  }
});

// Logout function
logoutBtn.addEventListener("click", async () => {
  await chrome.storage.local.remove(["token", "username"]);
  authSection.classList.remove("hidden");
  dashboardSection.classList.add("hidden");
  usernameInput.value = "";
  passwordInput.value = "";
});

// Refresh stats
refreshStatsBtn.addEventListener("click", loadDashboardStats);

// Load dashboard stats
async function loadDashboardStats() {
  try {
    const { token } = await chrome.storage.local.get("token");

    if (!token) {
      showError("Token expired. Please login again");
      return;
    }

    const response = await fetch(`${API_BASE_URL}/dashboard-stats`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (!response.ok) {
      showError("Failed to load stats");
      return;
    }

    const stats = await response.json();

    document.getElementById("stat-total").textContent =
      stats.total_emails_analyzed;
    document.getElementById("stat-safe").textContent = stats.safe_count;
    document.getElementById("stat-suspicious").textContent =
      stats.suspicious_count;
    document.getElementById("stat-high-risk").textContent =
      stats.high_risk_count;

    clearError();
  } catch (error) {
    showError(`Error: ${error.message}`);
  }
}

// Show dashboard
function showDashboard(username) {
  authSection.classList.add("hidden");
  dashboardSection.classList.remove("hidden");
  userNameDisplay.textContent = username;
  loadDashboardStats();
}

// Check if already logged in
async function checkAuth() {
  const { token, username } = await chrome.storage.local.get([
    "token",
    "username",
  ]);
  if (token && username) {
    showDashboard(username);
  }
}

// Error handling
function showError(message, isSuccess = false) {
  errorMessage.textContent = message;
  errorMessage.classList.remove("hidden");
  if (isSuccess) {
    errorMessage.style.color = "#10b981";
  } else {
    errorMessage.style.color = "#ef4444";
  }
  setTimeout(clearError, 5000);
}

function clearError() {
  errorMessage.classList.add("hidden");
  errorMessage.style.color = "#ef4444";
}

// Initialize
checkAuth();

// Consent modal helpers
function showConsentModal() {
  return new Promise((resolve) => {
    const modal = document.getElementById("consent-modal");
    const acceptBtn = document.getElementById("consent-accept");
    const cancelBtn = document.getElementById("consent-cancel");

    modal.classList.remove("hidden");

    function cleanup() {
      modal.classList.add("hidden");
      acceptBtn.removeEventListener("click", onAccept);
      cancelBtn.removeEventListener("click", onCancel);
    }

    function onAccept() {
      cleanup();
      resolve(true);
    }

    function onCancel() {
      cleanup();
      resolve(false);
    }

    acceptBtn.addEventListener("click", onAccept);
    cancelBtn.addEventListener("click", onCancel);
  });
}
