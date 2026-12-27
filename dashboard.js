// =================================
// STUDENT LIFE HELPER - STUDENT DASHBOARD
// =================================

// =================================
// 1. STORAGE KEYS AND HELPERS
// =================================

const KEYS = {
    accounts: "studentAccounts",
    classes: "studentClasses",
    assignments: "studentAssignments",
    announcements: "studentAnnouncements"
};

function readList(key) {
    try {
        const data = JSON.parse(localStorage.getItem(key) || "[]");
        return Array.isArray(data) ? data : [];
    } catch (error) {
        console.error("Unable to read " + key + ":", error);
        return [];
    }
}

function getCurrentUser() {
    const savedUser = sessionStorage.getItem("currentUser");

    if (!savedUser) {
        return null;
    }

    try {
        return JSON.parse(savedUser);
    } catch (error) {
        sessionStorage.removeItem("currentUser");
        return null;
    }
}

function capitalize(text) {
    return text ? text.charAt(0).toUpperCase() + text.slice(1) : "";
}

function sameText(a, b) {
    return String(a || "").toLowerCase() === String(b || "").toLowerCase();
}

// =================================
// 2. CHECK ACCESS
// =================================

const currentUser = getCurrentUser();

if (!currentUser) {
    window.location.replace("./index.html");
} else {
    startStudentDashboard(currentUser);
}

// =================================
// 3. STUDENT DASHBOARD
// =================================

function startStudentDashboard(user) {

    const $ = function (id) {
        return document.getElementById(id);
    };

    const isStudent = user.role === "student";

    // ---------- Small DOM builder (safe: uses textContent) ----------

    function el(tag, options, children) {
        const node = document.createElement(tag);
        const opts = options || {};

        if (opts.text !== undefined) node.textContent = opts.text;
        if (opts.className) node.className = opts.className;
        if (opts.colSpan) node.colSpan = opts.colSpan;

        (children || []).forEach(function (child) {
            node.appendChild(child);
        });

        return node;
    }

    function emptyRow(colSpan, message) {
        return el("tr", {}, [el("td", { colSpan: colSpan, text: message })]);
    }

    function formatDate(isoText) {
        const date = new Date(isoText);
        return isNaN(date.getTime()) ? "" : date.toLocaleString();
    }

    function formatDueDate(dueText) {
        const date = new Date(dueText + "T00:00:00");
        return isNaN(date.getTime()) ? dueText : date.toLocaleDateString();
    }

    function isOverdue(dueText) {
        const due = new Date(dueText + "T23:59:59");
        return !isNaN(due.getTime()) && due.getTime() < Date.now();
    }

    function getPersonName(username) {
        if (!username) return "Not assigned";

        const found = readList(KEYS.accounts).find(function (account) {
            return sameText(account.username, username);
        });

        return found ? (found.fullName || found.username) : username;
    }

    // ---------- Which classes this user sees ----------
    // Student: the classes they are enrolled in.
    // Teacher (preview): the classes they teach.
    // Admin (preview): all classes.

    function getVisibleClasses() {
        return readList(KEYS.classes).filter(function (cls) {

            if (user.role === "admin") {
                return true;
            }

            if (user.role === "teacher") {
                return sameText(cls.teacher, user.username);
            }

            return (cls.students || []).some(function (username) {
                return sameText(username, user.username);
            });
        });
    }

    function getVisibleAssignments(classes) {
        const classIds = classes.map(function (cls) {
            return cls.id;
        });

        return readList(KEYS.assignments)
            .filter(function (item) {
                return classIds.includes(item.classId);
            })
            .sort(function (a, b) {
                return String(a.dueDate).localeCompare(String(b.dueDate));
            });
    }

    // Students see announcements for everyone and for students.
    function getVisibleAnnouncements() {
        return readList(KEYS.announcements).filter(function (item) {
            return item.audience === "all" || item.audience === "students";
        });
    }

    // =================================
    // 4. DISPLAY USER INFORMATION
    // =================================

    const displayRole = capitalize(user.role);

    $("welcomeTitle").textContent = "Welcome, " + (user.fullName || "") + "!";
    $("userName").textContent = user.fullName || "";
    $("userUsername").textContent = user.username || "";
    $("userRole").textContent = displayRole;

    $("profileName").textContent = user.fullName || "";
    $("profileEmail").textContent = user.email || "";
    $("profileUsername").textContent = user.username || "";
    $("profileRole").textContent = displayRole;

    // Teachers and admins opening this page get a preview banner
    // and a link back to their own dashboard.
    if (!isStudent) {

        const backLink = $("backLink");

        backLink.href = user.role === "admin" ? "./admin.html" : "./teacher.html";
        backLink.textContent = user.role === "admin"
            ? "← Back to Admin Dashboard"
            : "← Back to Teacher Dashboard";
        backLink.classList.remove("hidden");

        $("previewBanner").textContent = user.role === "admin"
            ? "Preview mode: you are viewing the student dashboard as an administrator. All classes are shown."
            : "Preview mode: you are viewing the student dashboard as a teacher. The classes you teach are shown.";
        $("previewBanner").classList.remove("hidden");
    }

    // =================================
    // 5. CLASSES
    // =================================

    function renderClasses(classes) {
        const table = $("classesTable");

        table.replaceChildren();

        if (classes.length === 0) {
            table.appendChild(emptyRow(4, isStudent
                ? "You are not enrolled in any class yet."
                : "No classes to show yet."));
            return;
        }

        classes.forEach(function (cls, index) {
            table.appendChild(el("tr", {}, [
                el("td", { text: String(index + 1) }),
                el("td", { text: cls.name || "Not provided" }),
                el("td", { text: cls.description || "-" }),
                el("td", { text: getPersonName(cls.teacher) })
            ]));
        });
    }

    // =================================
    // 6. ASSIGNMENTS
    // =================================

    function renderAssignments(assignments, classes) {
        const table = $("assignmentsTable");

        table.replaceChildren();

        if (assignments.length === 0) {
            table.appendChild(emptyRow(5, "No assignments yet."));
            return;
        }

        assignments.forEach(function (item) {

            const cls = classes.find(function (c) {
                return c.id === item.classId;
            });

            const overdue = isOverdue(item.dueDate);

            const titleCell = el("td", {}, [
                el("strong", { text: item.title || "Untitled" })
            ]);

            if (item.description) {
                titleCell.appendChild(el("span", {
                    className: "pt-small",
                    text: item.description
                }));
            }

            table.appendChild(el("tr", {}, [
                titleCell,
                el("td", { text: cls ? cls.name : "Unknown class" }),
                el("td", { text: getPersonName(cls ? cls.teacher : item.teacher) }),
                el("td", { text: formatDueDate(item.dueDate) }),
                el("td", {}, [el("span", {
                    className: "pt-badge " + (overdue ? "pt-badge-overdue" : "pt-badge-open"),
                    text: overdue ? "Overdue" : "Open"
                })])
            ]));
        });
    }

    // =================================
    // 7. ANNOUNCEMENTS
    // =================================

    function renderAnnouncements(announcements) {
        const container = $("announcementList");

        container.replaceChildren();

        if (announcements.length === 0) {
            container.appendChild(el("div", {
                className: "pt-empty",
                text: "No announcements yet."
            }));
            return;
        }

        announcements.forEach(function (item) {
            container.appendChild(el("article", { className: "pt-announcement" }, [
                el("h4", { text: item.title || "Untitled" }),
                el("div", { className: "pt-meta" }, [
                    el("span", {
                        className: "pt-badge " + (item.audience === "students"
                            ? "pt-badge-student" : "pt-badge-all"),
                        text: item.audience === "students" ? "Students only" : "Everyone"
                    }),
                    el("span", {
                        text: "  " + formatDate(item.createdAt) +
                            " • by " + (item.author || "admin")
                    })
                ]),
                el("p", { text: item.message || "" })
            ]));
        });
    }

    // =================================
    // 8. LOAD EVERYTHING
    // =================================

    const classes = getVisibleClasses();
    const assignments = getVisibleAssignments(classes);
    const announcements = getVisibleAnnouncements();

    $("classCount").textContent = classes.length;
    $("assignmentCount").textContent = assignments.length;
    $("announcementCount").textContent = announcements.length;

    renderClasses(classes);
    renderAssignments(assignments, classes);
    renderAnnouncements(announcements);

    // =================================
    // 9. LOGOUT
    // =================================

    $("logoutButton").addEventListener("click", function () {
        sessionStorage.removeItem("currentUser");
        window.location.replace("./index.html");
    });
}