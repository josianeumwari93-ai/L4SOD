// =================================
// STUDENT LIFE HELPER - LOGIN & REGISTER
// =================================

// =================================
// 1. GET HTML ELEMENTS
// =================================

const loginForm = document.getElementById("loginForm");
const registerForm = document.getElementById("registerForm");

const loginTab = document.getElementById("loginTab");
const registerTab = document.getElementById("registerTab");

const loginMessage = document.getElementById("loginMessage");
const registerMessage = document.getElementById("registerMessage");

// Only these roles can be chosen on the public registration form.
// Admin accounts cannot be created from here.
const ALLOWED_PUBLIC_ROLES = ["student", "teacher"];

// =================================
// 2. SWITCH BETWEEN FORMS
// =================================

loginTab.addEventListener("click", function () {
    loginForm.classList.remove("hidden");
    registerForm.classList.add("hidden");

    loginTab.classList.add("active");
    registerTab.classList.remove("active");

    loginMessage.textContent = "";
    registerMessage.textContent = "";
});

registerTab.addEventListener("click", function () {
    registerForm.classList.remove("hidden");
    loginForm.classList.add("hidden");

    registerTab.classList.add("active");
    loginTab.classList.remove("active");

    loginMessage.textContent = "";
    registerMessage.textContent = "";
});

// =================================
// 3. SAVED ACCOUNTS
// =================================

function getAccounts() {
    try {
        const accounts = JSON.parse(
            localStorage.getItem("studentAccounts") || "[]"
        );

        return Array.isArray(accounts) ? accounts : [];

    } catch (error) {
        console.error("Unable to read accounts:", error);
        return [];
    }
}

function saveAccounts(accounts) {
    localStorage.setItem("studentAccounts", JSON.stringify(accounts));
}

// Default accounts for testing.
// CHANGE the admin password before using this system for real.
const DEFAULT_ACCOUNTS = [
    {
        fullName: "System Admin",
        username: "admin",
        email: "admin@example.com",
        role: "admin",
        password: "admin123"
    },
    {
        fullName: "Demo Student",
        username: "student",
        email: "student@example.com",
        role: "student",
        password: "12345"
    }
];

// Adds the default accounts once, if they do not exist yet.
// This makes the admin dashboard count them correctly.
function ensureDefaultAccounts() {
    const accounts = getAccounts();
    let changed = false;

    DEFAULT_ACCOUNTS.forEach(function (defaultAccount) {
        const exists = accounts.some(function (account) {
            return (account.username || "").toLowerCase() ===
                defaultAccount.username.toLowerCase();
        });

        if (!exists) {
            accounts.push(defaultAccount);
            changed = true;
        }
    });

    if (changed) {
        saveAccounts(accounts);
    }
}

ensureDefaultAccounts();

// =================================
// 4. CREATE ACCOUNT
// =================================

registerForm.addEventListener("submit", function (event) {
    event.preventDefault();

    const fullName = document.getElementById("fullName").value.trim();
    const username = document.getElementById("newUsername").value.trim();
    const email = document.getElementById("email").value.trim();
    const role = document.getElementById("accountRole").value;
    const password = document.getElementById("newPassword").value;
    const confirmPassword = document.getElementById("confirmPassword").value;

    if (!ALLOWED_PUBLIC_ROLES.includes(role)) {
        registerMessage.textContent = "Please select a valid account type.";
        registerMessage.style.color = "red";
        return;
    }

    if (password.length < 6) {
        registerMessage.textContent = "Password must contain at least 6 characters.";
        registerMessage.style.color = "red";
        return;
    }

    if (password !== confirmPassword) {
        registerMessage.textContent = "Passwords do not match.";
        registerMessage.style.color = "red";
        return;
    }

    const accounts = getAccounts();

    const accountExists = accounts.some(function (account) {
        return (account.username || "").toLowerCase() === username.toLowerCase()
            || (account.email || "").toLowerCase() === email.toLowerCase();
    });

    if (accountExists) {
        registerMessage.textContent = "Username or email already exists.";
        registerMessage.style.color = "red";
        return;
    }

    const newAccount = {
        fullName: fullName,
        username: username,
        email: email,
        role: role,
        password: password
    };

    accounts.push(newAccount);
    saveAccounts(accounts);

    registerMessage.textContent = "Account created successfully! You can now login.";
    registerMessage.style.color = "green";

    registerForm.reset();
});

// =================================
// 5. LOGIN
// =================================

loginForm.addEventListener("submit", function (event) {
    event.preventDefault();

    const username = document.getElementById("loginUsername").value.trim();
    const password = document.getElementById("loginPassword").value;

    const accounts = getAccounts();

    const currentUser = accounts.find(function (account) {
        return (account.username || "").toLowerCase() === username.toLowerCase()
            && account.password === password;
    });

    if (!currentUser) {
        loginMessage.textContent = "Invalid username or password.";
        loginMessage.style.color = "red";
        return;
    }

    const safeUser = {
        fullName: currentUser.fullName,
        username: currentUser.username,
        email: currentUser.email,
        role: currentUser.role
    };

    sessionStorage.setItem("currentUser", JSON.stringify(safeUser));

    loginMessage.textContent = "Login successful!";
    loginMessage.style.color = "green";

    // Send each user to the correct dashboard
    if (safeUser.role === "admin") {
        window.location.href = "./admin.html";
    } else if (safeUser.role === "teacher") {
        window.location.href = "./teacher.html";
    } else {
        window.location.href = "./dashboard.html";
    }
});