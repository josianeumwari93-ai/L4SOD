// ======================================
// STUDENT LIFE HELPER - TEACHER DASHBOARD
// ======================================

// ======================================
// 1. STORAGE KEYS AND HELPERS
// ======================================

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

function writeList(key, list) {
    localStorage.setItem(key, JSON.stringify(list));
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

function newId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

// ======================================
// 2. CHECK ACCESS
// ======================================

const currentUser = getCurrentUser();

if (!currentUser) {

    window.location.replace("./index.html");

} else if (currentUser.role !== "teacher" && currentUser.role !== "admin") {

    // Students cannot open the teacher page
    window.location.replace("./dashboard.html");

} else {

    startTeacherDashboard(currentUser);
}

// ======================================
// 3. TEACHER DASHBOARD
// ======================================

function startTeacherDashboard(user) {

    const $ = function (id) {
        return document.getElementById(id);
    };

    const isAdmin = user.role === "admin";

    // ---------- Small DOM builder (safe: uses textContent) ----------

    function el(tag, options, children) {
        const node = document.createElement(tag);
        const opts = options || {};

        if (opts.text !== undefined) node.textContent = opts.text;
        if (opts.className) node.className = opts.className;
        if (opts.type) node.type = opts.type;
        if (opts.href) node.href = opts.href;
        if (opts.colSpan) node.colSpan = opts.colSpan;
        if (opts.onClick) node.addEventListener("click", opts.onClick);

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

    // ---------- Message popup ----------

    let toastTimer = null;

    function notify(message, type) {
        const toast = $("ptToast");

        toast.textContent = message;
        toast.className = "pt-toast show " + (type || "success");

        clearTimeout(toastTimer);

        toastTimer = setTimeout(function () {
            toast.className = "pt-toast";
        }, 3500);
    }

    // ---------- Data helpers ----------

    // A teacher sees only their own classes. An admin sees all classes.
    function getMyClasses() {
        return readList(KEYS.classes).filter(function (cls) {
            return isAdmin || sameText(cls.teacher, user.username);
        });
    }

    function getStudentAccounts() {
        return readList(KEYS.accounts).filter(function (account) {
            return account.role === "student";
        });
    }

    function getTeacherName(username) {
        if (!username) return "Not assigned";

        const found = readList(KEYS.accounts).find(function (account) {
            return sameText(account.username, username);
        });

        return found ? (found.fullName || found.username) : username;
    }

    function getMyAssignments() {
        const classIds = getMyClasses().map(function (cls) {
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

    // ======================================
    // 4. DISPLAY TEACHER INFORMATION
    // ======================================

    const displayRole = capitalize(user.role);

    $("teacherWelcomeTitle").textContent = "Welcome, " + (user.fullName || "Teacher") + "!";
    $("teacherName").textContent = user.fullName || "";
    $("teacherUsername").textContent = user.username || "";
    $("teacherRole").textContent = displayRole;

    $("teacherProfileName").textContent = user.fullName || "";
    $("teacherProfileEmail").textContent = user.email || "";
    $("teacherProfileUsername").textContent = user.username || "";
    $("teacherProfileRole").textContent = displayRole;

    // Only an administrator sees the Admin Dashboard button.
    // A teacher never sees it.
    if (isAdmin) {
        $("dashboardButtons").appendChild(el("a", {
            className: "access-button admin-button",
            href: "./admin.html"
        }, [
            el("span", { text: "⚙️" }),
            el("strong", { text: "Admin Dashboard" }),
            el("small", { text: "Manage the whole system" })
        ]));
    }

    // ======================================
    // 5. OVERVIEW COUNTS
    // ======================================

    function updateCounts() {
        const classes = getMyClasses();

        const uniqueStudents = [];

        classes.forEach(function (cls) {
            (cls.students || []).forEach(function (username) {
                const lower = String(username).toLowerCase();

                if (!uniqueStudents.includes(lower)) {
                    uniqueStudents.push(lower);
                }
            });
        });

        $("teacherClassCount").textContent = classes.length;
        $("teacherStudentCount").textContent = uniqueStudents.length;
        $("teacherAssignmentCount").textContent = getMyAssignments().length;
    }

    // ======================================
    // 6. MY CLASSES AND CLASS ROSTER
    // ======================================

    let selectedClassId = null;

    function renderMyClasses() {
        const table = $("myClassesTable");
        const classes = getMyClasses();

        table.replaceChildren();

        if (classes.length === 0) {
            table.appendChild(emptyRow(6, isAdmin
                ? "No classes created yet."
                : "No classes assigned to you yet."));
            return;
        }

        classes.forEach(function (cls, index) {

            const count = Array.isArray(cls.students) ? cls.students.length : 0;

            const viewButton = el("button", {
                type: "button",
                className: "pt-btn pt-btn-primary pt-btn-sm",
                text: "View Students",
                onClick: function () {
                    selectedClassId = cls.id;
                    renderRoster();
                    $("classRoster").scrollIntoView({ behavior: "smooth", block: "nearest" });
                }
            });

            table.appendChild(el("tr", {}, [
                el("td", { text: String(index + 1) }),
                el("td", { text: cls.name || "Not provided" }),
                el("td", { text: cls.description || "-" }),
                el("td", { text: getTeacherName(cls.teacher) }),
                el("td", { text: String(count) }),
                el("td", {}, [el("div", { className: "pt-actions" }, [viewButton])])
            ]));
        });
    }

    function renderRoster() {
        const box = $("classRoster");

        box.replaceChildren();

        const cls = getMyClasses().find(function (item) {
            return item.id === selectedClassId;
        });

        if (!cls) {
            box.classList.add("hidden");
            return;
        }

        const students = getStudentAccounts();

        const enrolled = (cls.students || []).map(function (username) {
            const found = students.find(function (student) {
                return sameText(student.username, username);
            });

            return found || { fullName: "", username: username, email: "" };
        });

        const closeButton = el("button", {
            type: "button",
            className: "pt-btn pt-btn-secondary pt-btn-sm",
            text: "Close",
            onClick: function () {
                selectedClassId = null;
                renderRoster();
            }
        });

        box.appendChild(el("div", { className: "pt-card-header" }, [
            el("h3", { text: "Students in " + (cls.name || "class") }),
            closeButton
        ]));

        const tbody = el("tbody");

        if (enrolled.length === 0) {
            tbody.appendChild(emptyRow(4, "No students are enrolled in this class yet."));
        } else {
            enrolled.forEach(function (student, index) {
                tbody.appendChild(el("tr", {}, [
                    el("td", { text: String(index + 1) }),
                    el("td", { text: student.fullName || "Not provided" }),
                    el("td", { text: student.username || "Not provided" }),
                    el("td", { text: student.email || "Not provided" })
                ]));
            });
        }

        const headRow = el("tr", {}, [
            el("th", { text: "No." }),
            el("th", { text: "Full Name" }),
            el("th", { text: "Username" }),
            el("th", { text: "Email" })
        ]);

        box.appendChild(el("div", { className: "pt-table-wrap" }, [
            el("table", {}, [el("thead", {}, [headRow]), tbody])
        ]));

        box.classList.remove("hidden");
    }

    // ======================================
    // 7. ASSIGNMENTS
    // ======================================

    function fillClassSelect() {
        const select = $("assignmentClass");
        const previous = select.value;
        const classes = getMyClasses();

        select.replaceChildren();

        classes.forEach(function (cls) {
            const option = document.createElement("option");
            option.value = cls.id;
            option.textContent = cls.name;
            select.appendChild(option);
        });

        if (previous && classes.some(function (cls) { return cls.id === previous; })) {
            select.value = previous;
        }

        const hasClasses = classes.length > 0;

        $("assignmentHint").classList.toggle("hidden", hasClasses);
        $("assignmentSubmit").disabled = !hasClasses;
    }

    function renderAssignments() {
        const table = $("assignmentsTable");
        const assignments = getMyAssignments();
        const classes = getMyClasses();

        table.replaceChildren();

        if (assignments.length === 0) {
            table.appendChild(emptyRow(5, "No assignments created yet."));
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

            const deleteButton = el("button", {
                type: "button",
                className: "pt-btn pt-btn-danger pt-btn-sm",
                text: "Delete",
                onClick: function () { deleteAssignment(item.id); }
            });

            table.appendChild(el("tr", {}, [
                titleCell,
                el("td", { text: cls ? cls.name : "Unknown class" }),
                el("td", { text: formatDueDate(item.dueDate) }),
                el("td", {}, [el("span", {
                    className: "pt-badge " + (overdue ? "pt-badge-overdue" : "pt-badge-open"),
                    text: overdue ? "Overdue" : "Open"
                })]),
                el("td", {}, [el("div", { className: "pt-actions" }, [deleteButton])])
            ]));
        });
    }

    $("assignmentForm").addEventListener("submit", function (event) {
        event.preventDefault();

        const classId = $("assignmentClass").value;
        const title = $("assignmentTitle").value.trim();
        const dueDate = $("assignmentDue").value;
        const description = $("assignmentDescription").value.trim();

        const myClass = getMyClasses().find(function (cls) {
            return cls.id === classId;
        });

        if (!myClass) {
            notify("Please select one of your classes.", "error");
            return;
        }

        if (!title || !dueDate) {
            notify("Please fill in the title and the due date.", "error");
            return;
        }

        const assignments = readList(KEYS.assignments);

        assignments.push({
            id: newId(),
            classId: classId,
            title: title,
            description: description,
            dueDate: dueDate,
            teacher: user.username,
            createdAt: new Date().toISOString()
        });

        writeList(KEYS.assignments, assignments);

        $("assignmentForm").reset();
        refreshAll();
        notify("Assignment created.");
    });

    function deleteAssignment(id) {
        const assignments = readList(KEYS.assignments);

        const target = assignments.find(function (item) {
            return item.id === id;
        });

        if (!target) return;

        if (!window.confirm("Delete assignment \"" + target.title + "\"?")) {
            return;
        }

        writeList(KEYS.assignments, assignments.filter(function (item) {
            return item.id !== id;
        }));

        refreshAll();
        notify("Assignment deleted.");
    }

    // ======================================
    // 8. ANNOUNCEMENTS (for teachers)
    // ======================================

    function renderAnnouncements() {
        const container = $("teacherAnnouncements");

        const announcements = readList(KEYS.announcements).filter(function (item) {
            return item.audience === "all" || item.audience === "teachers";
        });

        container.replaceChildren();

        if (announcements.length === 0) {
            container.appendChild(el("div", {
                className: "pt-empty",
                text: "No announcements for teachers yet."
            }));
            return;
        }

        announcements.forEach(function (item) {
            container.appendChild(el("article", { className: "pt-announcement" }, [
                el("h4", { text: item.title || "Untitled" }),
                el("div", { className: "pt-meta" }, [
                    el("span", {
                        className: "pt-badge " + (item.audience === "teachers"
                            ? "pt-badge-teacher" : "pt-badge-all"),
                        text: item.audience === "teachers" ? "Teachers only" : "Everyone"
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

    // ======================================
    // 9. MANAGE STUDENTS (all students, searchable)
    // ======================================

    const studentsTable = $("studentsTable");
    const totalStudentsElement = $("totalStudents");
    const studentSearch = $("studentSearch");

    function displayStudents(searchText) {
        const search = (searchText || "").toLowerCase();
        const students = getStudentAccounts();

        totalStudentsElement.textContent = students.length;

        const filtered = students.filter(function (student) {
            const name = (student.fullName || "").toLowerCase();
            const username = (student.username || "").toLowerCase();

            return name.includes(search) || username.includes(search);
        });

        studentsTable.replaceChildren();

        if (filtered.length === 0) {
            studentsTable.appendChild(emptyRow(4, students.length === 0
                ? "No students registered yet."
                : "No matching students found."));
            return;
        }

        filtered.forEach(function (student, index) {
            studentsTable.appendChild(el("tr", {}, [
                el("td", { text: String(index + 1) }),
                el("td", { text: student.fullName || "Not provided" }),
                el("td", { text: student.username || "Not provided" }),
                el("td", { text: student.email || "Not provided" })
            ]));
        });
    }

    studentSearch.addEventListener("input", function () {
        displayStudents(studentSearch.value.trim());
    });

    // ======================================
    // 10. REFRESH EVERYTHING
    // ======================================

    function refreshAll() {
        updateCounts();
        renderMyClasses();
        renderRoster();
        fillClassSelect();
        renderAssignments();
        renderAnnouncements();
        displayStudents(studentSearch.value.trim());
    }

    refreshAll();

    // ======================================
    // 11. LOGOUT
    // ======================================

    $("teacherLogoutButton").addEventListener("click", function () {
        sessionStorage.removeItem("currentUser");
        window.location.replace("./index.html");
    });
}