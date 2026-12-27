// =====================================
// STUDENT LIFE HELPER - ADMIN DASHBOARD
// Full system management
// =====================================

// =====================================
// 1. STORAGE KEYS AND HELPERS
// =====================================

const KEYS = {
    accounts: "studentAccounts",
    classes: "studentClasses",
    announcements: "studentAnnouncements",
    log: "adminActivityLog"
};

const VALID_ROLES = ["student", "teacher", "admin"];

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

function newId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function sameText(a, b) {
    return String(a || "").toLowerCase() === String(b || "").toLowerCase();
}

// =====================================
// 2. CHECK ACCESS
// =====================================

const currentAdmin = getCurrentUser();

if (!currentAdmin) {

    window.location.replace("./index.html");

} else if (currentAdmin.role !== "admin") {

    if (currentAdmin.role === "teacher") {
        window.location.replace("./teacher.html");
    } else {
        window.location.replace("./dashboard.html");
    }

} else {

    startAdminDashboard(currentAdmin);
}

// =====================================
// 3. ADMIN DASHBOARD
// =====================================

function startAdminDashboard(admin) {

    const $ = function (id) {
        return document.getElementById(id);
    };

    // ---------- Small DOM builder (safe: uses textContent) ----------

    function el(tag, options, children) {
        const node = document.createElement(tag);
        const opts = options || {};

        if (opts.text !== undefined) node.textContent = opts.text;
        if (opts.className) node.className = opts.className;
        if (opts.type) node.type = opts.type;
        if (opts.value !== undefined) node.value = opts.value;
        if (opts.placeholder) node.placeholder = opts.placeholder;
        if (opts.colSpan) node.colSpan = opts.colSpan;
        if (opts.onClick) node.addEventListener("click", opts.onClick);

        (children || []).forEach(function (child) {
            node.appendChild(child);
        });

        return node;
    }

    function field(labelText, input) {
        return el("div", { className: "am-field" }, [
            el("label", { text: labelText }),
            input
        ]);
    }

    function roleBadge(role) {
        return el("span", {
            className: "am-badge am-badge-" + role,
            text: capitalize(role)
        });
    }

    function formatDate(isoText) {
        const date = new Date(isoText);
        return isNaN(date.getTime()) ? "" : date.toLocaleString();
    }

    // ---------- Message popup ----------

    let toastTimer = null;

    function notify(message, type) {
        const toast = $("adminToast");

        toast.textContent = message;
        toast.className = "am-toast show " + (type || "success");

        clearTimeout(toastTimer);

        toastTimer = setTimeout(function () {
            toast.className = "am-toast";
        }, 3500);
    }

    // ---------- Modal window ----------

    function openModal(title, nodes) {
        $("modalTitle").textContent = title;
        $("modalBody").replaceChildren.apply($("modalBody"), nodes);
        $("modalOverlay").classList.remove("hidden");
    }

    function closeModal() {
        $("modalOverlay").classList.add("hidden");
        $("modalBody").replaceChildren();
    }

    $("modalClose").addEventListener("click", closeModal);

    $("modalOverlay").addEventListener("click", function (event) {
        if (event.target === $("modalOverlay")) {
            closeModal();
        }
    });

    // ---------- Session ----------

    function saveSession() {
        sessionStorage.setItem("currentUser", JSON.stringify({
            fullName: admin.fullName,
            username: admin.username,
            email: admin.email,
            role: admin.role
        }));
    }

    function isSelf(username) {
        return sameText(username, admin.username);
    }

    // ---------- Activity log ----------

    function logActivity(action) {
        const log = readList(KEYS.log);

        log.unshift({
            time: new Date().toISOString(),
            admin: admin.username,
            action: action
        });

        writeList(KEYS.log, log.slice(0, 200));
    }

    // ---------- Account helpers ----------

    function isDuplicate(accounts, username, email, ignoreUsername) {
        return accounts.some(function (account) {

            if (ignoreUsername && sameText(account.username, ignoreUsername)) {
                return false;
            }

            return sameText(account.username, username)
                || sameText(account.email, email);
        });
    }

    function countAdmins(accounts) {
        return accounts.filter(function (account) {
            return account.role === "admin";
        }).length;
    }

    // Removes a user from every class (as teacher and as student)
    function detachFromClasses(username) {
        const classes = readList(KEYS.classes);
        let changed = false;

        classes.forEach(function (cls) {

            if (sameText(cls.teacher, username)) {
                cls.teacher = "";
                changed = true;
            }

            if (Array.isArray(cls.students)) {
                const remaining = cls.students.filter(function (student) {
                    return !sameText(student, username);
                });

                if (remaining.length !== cls.students.length) {
                    cls.students = remaining;
                    changed = true;
                }
            }
        });

        if (changed) {
            writeList(KEYS.classes, classes);
        }
    }

    // Updates a username inside every class
    function renameInClasses(oldUsername, newUsername) {
        const classes = readList(KEYS.classes);
        let changed = false;

        classes.forEach(function (cls) {

            if (sameText(cls.teacher, oldUsername)) {
                cls.teacher = newUsername;
                changed = true;
            }

            if (Array.isArray(cls.students)) {
                cls.students = cls.students.map(function (student) {
                    if (sameText(student, oldUsername)) {
                        changed = true;
                        return newUsername;
                    }
                    return student;
                });
            }
        });

        if (changed) {
            writeList(KEYS.classes, classes);
        }
    }

    function getFullName(username) {
        const found = readList(KEYS.accounts).find(function (account) {
            return sameText(account.username, username);
        });

        return found ? found.fullName : "";
    }

    // =====================================
    // 4. OVERVIEW STATISTICS
    // =====================================

    function updateStatistics() {
        const accounts = readList(KEYS.accounts);

        function countRole(role) {
            return accounts.filter(function (account) {
                return account.role === role;
            }).length;
        }

        $("totalStudents").textContent = countRole("student");
        $("totalTeachers").textContent = countRole("teacher");
        $("totalAdmins").textContent = countRole("admin");
        $("totalAccounts").textContent = accounts.length;

        $("totalClasses").textContent = readList(KEYS.classes).length;
        $("totalAnnouncements").textContent = readList(KEYS.announcements).length;
        $("totalLogs").textContent = readList(KEYS.log).length;
    }

    // =====================================
    // 5. MANAGE USERS
    // =====================================

    function renderUsers() {
        const table = $("usersTable");
        const accounts = readList(KEYS.accounts);

        const search = $("userSearch").value.trim().toLowerCase();
        const roleFilter = $("userRoleFilter").value;

        const filtered = accounts.filter(function (account) {

            const matchesRole =
                roleFilter === "all" || account.role === roleFilter;

            const matchesSearch =
                (account.fullName || "").toLowerCase().includes(search) ||
                (account.username || "").toLowerCase().includes(search) ||
                (account.email || "").toLowerCase().includes(search);

            return matchesRole && matchesSearch;
        });

        table.replaceChildren();

        if (filtered.length === 0) {
            table.appendChild(el("tr", {}, [
                el("td", {
                    colSpan: 6,
                    text: accounts.length === 0
                        ? "No users registered yet."
                        : "No matching users found."
                })
            ]));
            return;
        }

        filtered.forEach(function (account, index) {

            const actions = el("div", { className: "am-actions" }, [
                el("button", {
                    type: "button",
                    className: "am-btn am-btn-primary am-btn-sm",
                    text: "Edit",
                    onClick: function () { openEditUser(account.username); }
                }),
                el("button", {
                    type: "button",
                    className: "am-btn am-btn-secondary am-btn-sm",
                    text: "Reset Password",
                    onClick: function () { resetUserPassword(account.username); }
                }),
                el("button", {
                    type: "button",
                    className: "am-btn am-btn-danger am-btn-sm",
                    text: "Delete",
                    onClick: function () { deleteUser(account.username); }
                })
            ]);

            const nameText = (account.fullName || "Not provided") +
                (isSelf(account.username) ? " (You)" : "");

            table.appendChild(el("tr", {}, [
                el("td", { text: String(index + 1) }),
                el("td", { text: nameText }),
                el("td", { text: account.username || "Not provided" }),
                el("td", { text: account.email || "Not provided" }),
                el("td", {}, [roleBadge(account.role)]),
                el("td", {}, [actions])
            ]));
        });
    }

    // ---------- Add user ----------

    $("addUserForm").addEventListener("submit", function (event) {
        event.preventDefault();

        const fullName = $("addFullName").value.trim();
        const username = $("addUsername").value.trim();
        const email = $("addEmail").value.trim();
        const role = $("addRole").value;
        const password = $("addPassword").value;

        if (!VALID_ROLES.includes(role)) {
            notify("Please select a valid account type.", "error");
            return;
        }

        if (password.length < 6) {
            notify("Password must contain at least 6 characters.", "error");
            return;
        }

        const accounts = readList(KEYS.accounts);

        if (isDuplicate(accounts, username, email)) {
            notify("Username or email already exists.", "error");
            return;
        }

        accounts.push({
            fullName: fullName,
            username: username,
            email: email,
            role: role,
            password: password
        });

        writeList(KEYS.accounts, accounts);
        logActivity("Added " + role + " account: " + username);

        $("addUserForm").reset();
        refreshAll();
        notify("User added successfully.");
    });

    // ---------- Edit user ----------

    function openEditUser(username) {
        const accounts = readList(KEYS.accounts);

        const original = accounts.find(function (account) {
            return sameText(account.username, username);
        });

        if (!original) return;

        const self = isSelf(original.username);

        const nameInput = el("input", { type: "text", value: original.fullName || "" });
        const usernameInput = el("input", { type: "text", value: original.username || "" });
        const emailInput = el("input", { type: "email", value: original.email || "" });
        const roleSelect = el("select");

        VALID_ROLES.forEach(function (role) {
            const option = el("option", { text: capitalize(role) });
            option.value = role;
            roleSelect.appendChild(option);
        });

        roleSelect.value = original.role;
        roleSelect.disabled = self;

        const errorText = el("p", { className: "am-modal-error" });

        const saveButton = el("button", {
            type: "button",
            className: "am-btn am-btn-primary",
            text: "Save Changes",
            onClick: function () {

                const fullName = nameInput.value.trim();
                const newUsername = usernameInput.value.trim();
                const email = emailInput.value.trim();
                const role = roleSelect.value;

                if (!fullName || !newUsername || !email) {
                    errorText.textContent = "Please fill in all fields.";
                    return;
                }

                if (!email.includes("@")) {
                    errorText.textContent = "Please enter a valid email.";
                    return;
                }

                const list = readList(KEYS.accounts);

                const index = list.findIndex(function (account) {
                    return sameText(account.username, original.username);
                });

                if (index === -1) {
                    errorText.textContent = "This user no longer exists.";
                    return;
                }

                if (isDuplicate(list, newUsername, email, original.username)) {
                    errorText.textContent = "Username or email already used by another account.";
                    return;
                }

                if (original.role === "admin" && role !== "admin"
                        && countAdmins(list) <= 1) {
                    errorText.textContent = "You cannot remove the last administrator.";
                    return;
                }

                const usernameChanged = original.username !== newUsername;
                const roleChanged = original.role !== role;

                list[index].fullName = fullName;
                list[index].username = newUsername;
                list[index].email = email;
                list[index].role = role;

                writeList(KEYS.accounts, list);

                if (usernameChanged) {
                    renameInClasses(original.username, newUsername);
                }

                if (roleChanged) {
                    detachFromClasses(newUsername);
                }

                if (self) {
                    admin.fullName = fullName;
                    admin.username = newUsername;
                    admin.email = email;
                    saveSession();
                }

                logActivity("Updated account: " + original.username +
                    (usernameChanged ? " (now " + newUsername + ")" : "") +
                    (roleChanged ? " - role changed to " + role : ""));

                closeModal();
                refreshAll();
                notify("User updated successfully.");
            }
        });

        const cancelButton = el("button", {
            type: "button",
            className: "am-btn am-btn-secondary",
            text: "Cancel",
            onClick: closeModal
        });

        openModal("Edit User", [
            field("Full Name", nameInput),
            field("Username", usernameInput),
            field("Email", emailInput),
            field(self ? "Role (you cannot change your own role)" : "Role", roleSelect),
            errorText,
            el("div", { className: "am-button-row" }, [saveButton, cancelButton])
        ]);
    }

    // ---------- Reset password ----------

    function resetUserPassword(username) {
        const newPassword = window.prompt(
            "Enter a new password for " + username + " (at least 6 characters):"
        );

        if (newPassword === null) return;

        if (newPassword.length < 6) {
            notify("Password must contain at least 6 characters.", "error");
            return;
        }

        const accounts = readList(KEYS.accounts);

        const index = accounts.findIndex(function (account) {
            return sameText(account.username, username);
        });

        if (index === -1) return;

        accounts[index].password = newPassword;
        writeList(KEYS.accounts, accounts);

        logActivity("Reset password for: " + username);
        refreshAll();
        notify("Password reset successfully.");
    }

    // ---------- Delete user ----------

    function deleteUser(username) {

        if (isSelf(username)) {
            notify("You cannot delete your own account.", "error");
            return;
        }

        const accounts = readList(KEYS.accounts);

        const target = accounts.find(function (account) {
            return sameText(account.username, username);
        });

        if (!target) return;

        if (target.role === "admin" && countAdmins(accounts) <= 1) {
            notify("You cannot delete the last administrator.", "error");
            return;
        }

        if (!window.confirm("Delete account \"" + username + "\"? This cannot be undone.")) {
            return;
        }

        const remaining = accounts.filter(function (account) {
            return !sameText(account.username, username);
        });

        writeList(KEYS.accounts, remaining);
        detachFromClasses(username);

        logActivity("Deleted " + target.role + " account: " + username);
        refreshAll();
        notify("User deleted.");
    }

    $("userSearch").addEventListener("input", renderUsers);
    $("userRoleFilter").addEventListener("change", renderUsers);

    // =====================================
    // 6. MANAGE CLASSES
    // =====================================

    function fillTeacherSelect(select, selectedUsername) {
        select.replaceChildren();

        const none = el("option", { text: "No teacher assigned" });
        none.value = "";
        select.appendChild(none);

        readList(KEYS.accounts)
            .filter(function (account) {
                return account.role === "teacher";
            })
            .forEach(function (teacher) {
                const option = el("option", {
                    text: (teacher.fullName || teacher.username) +
                        " (" + teacher.username + ")"
                });
                option.value = teacher.username;
                select.appendChild(option);
            });

        select.value = selectedUsername || "";
    }

    function renderClasses() {
        const table = $("classesTable");
        const classes = readList(KEYS.classes);

        fillTeacherSelect($("addClassTeacher"), $("addClassTeacher").value);

        table.replaceChildren();

        if (classes.length === 0) {
            table.appendChild(el("tr", {}, [
                el("td", { colSpan: 6, text: "No classes created yet." })
            ]));
            return;
        }

        classes.forEach(function (cls, index) {

            const teacherName = cls.teacher
                ? (getFullName(cls.teacher) || cls.teacher)
                : "Not assigned";

            const studentCount = Array.isArray(cls.students)
                ? cls.students.length
                : 0;

            const actions = el("div", { className: "am-actions" }, [
                el("button", {
                    type: "button",
                    className: "am-btn am-btn-primary am-btn-sm",
                    text: "Edit",
                    onClick: function () { openEditClass(cls.id); }
                }),
                el("button", {
                    type: "button",
                    className: "am-btn am-btn-secondary am-btn-sm",
                    text: "Students",
                    onClick: function () { openClassStudents(cls.id); }
                }),
                el("button", {
                    type: "button",
                    className: "am-btn am-btn-danger am-btn-sm",
                    text: "Delete",
                    onClick: function () { deleteClass(cls.id); }
                })
            ]);

            table.appendChild(el("tr", {}, [
                el("td", { text: String(index + 1) }),
                el("td", { text: cls.name || "Not provided" }),
                el("td", { text: cls.description || "-" }),
                el("td", { text: teacherName }),
                el("td", { text: String(studentCount) }),
                el("td", {}, [actions])
            ]));
        });
    }

    $("addClassForm").addEventListener("submit", function (event) {
        event.preventDefault();

        const name = $("addClassName").value.trim();
        const description = $("addClassDescription").value.trim();
        const teacher = $("addClassTeacher").value;

        if (!name) {
            notify("Please enter a class name.", "error");
            return;
        }

        const classes = readList(KEYS.classes);

        const exists = classes.some(function (cls) {
            return sameText(cls.name, name);
        });

        if (exists) {
            notify("A class with this name already exists.", "error");
            return;
        }

        classes.push({
            id: newId(),
            name: name,
            description: description,
            teacher: teacher,
            students: [],
            createdAt: new Date().toISOString()
        });

        writeList(KEYS.classes, classes);
        logActivity("Created class: " + name);

        $("addClassForm").reset();
        refreshAll();
        notify("Class created successfully.");
    });

    function openEditClass(classId) {
        const classes = readList(KEYS.classes);

        const cls = classes.find(function (item) {
            return item.id === classId;
        });

        if (!cls) return;

        const nameInput = el("input", { type: "text", value: cls.name || "" });
        const descriptionInput = el("input", { type: "text", value: cls.description || "" });
        const teacherSelect = el("select");

        fillTeacherSelect(teacherSelect, cls.teacher);

        const errorText = el("p", { className: "am-modal-error" });

        const saveButton = el("button", {
            type: "button",
            className: "am-btn am-btn-primary",
            text: "Save Changes",
            onClick: function () {

                const name = nameInput.value.trim();

                if (!name) {
                    errorText.textContent = "Please enter a class name.";
                    return;
                }

                const list = readList(KEYS.classes);

                const duplicate = list.some(function (item) {
                    return item.id !== classId && sameText(item.name, name);
                });

                if (duplicate) {
                    errorText.textContent = "Another class already uses this name.";
                    return;
                }

                const target = list.find(function (item) {
                    return item.id === classId;
                });

                if (!target) {
                    errorText.textContent = "This class no longer exists.";
                    return;
                }

                target.name = name;
                target.description = descriptionInput.value.trim();
                target.teacher = teacherSelect.value;

                writeList(KEYS.classes, list);
                logActivity("Updated class: " + name);

                closeModal();
                refreshAll();
                notify("Class updated successfully.");
            }
        });

        const cancelButton = el("button", {
            type: "button",
            className: "am-btn am-btn-secondary",
            text: "Cancel",
            onClick: closeModal
        });

        openModal("Edit Class", [
            field("Class Name", nameInput),
            field("Description", descriptionInput),
            field("Teacher", teacherSelect),
            errorText,
            el("div", { className: "am-button-row" }, [saveButton, cancelButton])
        ]);
    }

    function openClassStudents(classId) {
        const classes = readList(KEYS.classes);

        const cls = classes.find(function (item) {
            return item.id === classId;
        });

        if (!cls) return;

        const students = readList(KEYS.accounts).filter(function (account) {
            return account.role === "student";
        });

        const checkboxes = [];
        const listBox = el("div", { className: "am-check-list" });

        if (students.length === 0) {
            listBox.appendChild(el("p", {
                className: "am-hint",
                text: "No students registered yet."
            }));
        }

        students.forEach(function (student) {

            const checkbox = el("input", { type: "checkbox" });
            checkbox.value = student.username;
            checkbox.checked = (cls.students || []).some(function (enrolled) {
                return sameText(enrolled, student.username);
            });

            checkboxes.push(checkbox);

            listBox.appendChild(el("label", { className: "am-check-item" }, [
                checkbox,
                el("span", {
                    text: (student.fullName || student.username) +
                        " (" + student.username + ")"
                })
            ]));
        });

        const saveButton = el("button", {
            type: "button",
            className: "am-btn am-btn-primary",
            text: "Save Students",
            onClick: function () {

                const list = readList(KEYS.classes);

                const target = list.find(function (item) {
                    return item.id === classId;
                });

                if (!target) {
                    closeModal();
                    return;
                }

                target.students = checkboxes
                    .filter(function (checkbox) { return checkbox.checked; })
                    .map(function (checkbox) { return checkbox.value; });

                writeList(KEYS.classes, list);
                logActivity("Updated students of class: " + target.name +
                    " (" + target.students.length + " enrolled)");

                closeModal();
                refreshAll();
                notify("Class students updated.");
            }
        });

        const cancelButton = el("button", {
            type: "button",
            className: "am-btn am-btn-secondary",
            text: "Cancel",
            onClick: closeModal
        });

        openModal("Students in " + (cls.name || "class"), [
            listBox,
            el("div", { className: "am-button-row" }, [saveButton, cancelButton])
        ]);
    }

    function deleteClass(classId) {
        const classes = readList(KEYS.classes);

        const target = classes.find(function (item) {
            return item.id === classId;
        });

        if (!target) return;

        if (!window.confirm("Delete class \"" + target.name + "\"? This cannot be undone.")) {
            return;
        }

        writeList(KEYS.classes, classes.filter(function (item) {
            return item.id !== classId;
        }));

        logActivity("Deleted class: " + target.name);
        refreshAll();
        notify("Class deleted.");
    }

    // =====================================
    // 7. ANNOUNCEMENTS
    // =====================================

    const AUDIENCE_LABELS = {
        all: "Everyone",
        students: "Students only",
        teachers: "Teachers only"
    };

    function renderAnnouncements() {
        const container = $("announcementList");
        const announcements = readList(KEYS.announcements);

        container.replaceChildren();

        if (announcements.length === 0) {
            container.appendChild(el("div", {
                className: "am-empty",
                text: "No announcements posted yet."
            }));
            return;
        }

        announcements.forEach(function (item) {

            const audienceKey = AUDIENCE_LABELS[item.audience] ? item.audience : "all";

            container.appendChild(el("article", { className: "am-announcement" }, [
                el("h4", { text: item.title || "Untitled" }),
                el("div", { className: "am-meta" }, [
                    el("span", {
                        className: "am-badge am-badge-" +
                            (audienceKey === "students" ? "student"
                                : audienceKey === "teachers" ? "teacher" : "all"),
                        text: AUDIENCE_LABELS[audienceKey]
                    }),
                    el("span", {
                        text: "  " + formatDate(item.createdAt) +
                            " • by " + (item.author || "admin")
                    })
                ]),
                el("p", { text: item.message || "" }),
                el("button", {
                    type: "button",
                    className: "am-btn am-btn-danger am-btn-sm",
                    text: "Delete",
                    onClick: function () { deleteAnnouncement(item.id); }
                })
            ]));
        });
    }

    $("addAnnouncementForm").addEventListener("submit", function (event) {
        event.preventDefault();

        const title = $("announcementTitle").value.trim();
        const message = $("announcementMessage").value.trim();
        const audience = $("announcementAudience").value;

        if (!title || !message) {
            notify("Please fill in the title and message.", "error");
            return;
        }

        const announcements = readList(KEYS.announcements);

        announcements.unshift({
            id: newId(),
            title: title,
            message: message,
            audience: AUDIENCE_LABELS[audience] ? audience : "all",
            author: admin.username,
            createdAt: new Date().toISOString()
        });

        writeList(KEYS.announcements, announcements);
        logActivity("Posted announcement: " + title);

        $("addAnnouncementForm").reset();
        refreshAll();
        notify("Announcement posted.");
    });

    function deleteAnnouncement(id) {
        const announcements = readList(KEYS.announcements);

        const target = announcements.find(function (item) {
            return item.id === id;
        });

        if (!target) return;

        if (!window.confirm("Delete announcement \"" + target.title + "\"?")) {
            return;
        }

        writeList(KEYS.announcements, announcements.filter(function (item) {
            return item.id !== id;
        }));

        logActivity("Deleted announcement: " + target.title);
        refreshAll();
        notify("Announcement deleted.");
    }

    // =====================================
    // 8. ACTIVITY LOG
    // =====================================

    function renderLog() {
        const table = $("logTable");
        const log = readList(KEYS.log);

        table.replaceChildren();

        if (log.length === 0) {
            table.appendChild(el("tr", {}, [
                el("td", { colSpan: 3, text: "No activity recorded yet." })
            ]));
            return;
        }

        log.forEach(function (entry) {
            table.appendChild(el("tr", {}, [
                el("td", { text: formatDate(entry.time) }),
                el("td", { text: entry.admin || "" }),
                el("td", { text: entry.action || "" })
            ]));
        });
    }

    $("clearLogButton").addEventListener("click", function () {

        if (!window.confirm("Clear the whole activity log?")) {
            return;
        }

        writeList(KEYS.log, []);
        refreshAll();
        notify("Activity log cleared.");
    });

    // =====================================
    // 9. BACKUP, IMPORT AND RESET
    // =====================================

    $("exportButton").addEventListener("click", function () {

        const data = {
            app: "Student Life Helper",
            exportedAt: new Date().toISOString(),
            accounts: readList(KEYS.accounts),
            classes: readList(KEYS.classes),
            announcements: readList(KEYS.announcements),
            activityLog: readList(KEYS.log)
        };

        const blob = new Blob(
            [JSON.stringify(data, null, 2)],
            { type: "application/json" }
        );

        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");

        link.href = url;
        link.download = "student-life-helper-backup-" +
            new Date().toISOString().slice(0, 10) + ".json";

        document.body.appendChild(link);
        link.click();
        link.remove();

        URL.revokeObjectURL(url);

        logActivity("Exported a system backup");
        refreshAll();
        notify("Backup downloaded.");
    });

    $("importButton").addEventListener("click", function () {
        $("importFile").click();
    });

    $("importFile").addEventListener("change", function () {

        const file = $("importFile").files[0];

        if (!file) return;

        const reader = new FileReader();

        reader.onload = function () {

            let data;

            try {
                data = JSON.parse(reader.result);
            } catch (error) {
                notify("This file is not a valid backup.", "error");
                $("importFile").value = "";
                return;
            }

            const accounts = data && data.accounts;

            const accountsValid = Array.isArray(accounts)
                && accounts.every(function (account) {
                    return account
                        && typeof account.username === "string"
                        && typeof account.password === "string"
                        && VALID_ROLES.includes(account.role);
                });

            if (!accountsValid || countAdmins(accounts) < 1) {
                notify("Backup rejected: it must contain valid accounts and at least one admin.", "error");
                $("importFile").value = "";
                return;
            }

            if (!window.confirm(
                "This will REPLACE all current data with the backup (" +
                accounts.length + " accounts). Continue?"
            )) {
                $("importFile").value = "";
                return;
            }

            writeList(KEYS.accounts, accounts);
            writeList(KEYS.classes, Array.isArray(data.classes) ? data.classes : []);
            writeList(KEYS.announcements, Array.isArray(data.announcements) ? data.announcements : []);
            writeList(KEYS.log, Array.isArray(data.activityLog) ? data.activityLog : []);

            $("importFile").value = "";

            const stillAdmin = accounts.find(function (account) {
                return sameText(account.username, admin.username)
                    && account.role === "admin";
            });

            if (!stillAdmin) {
                sessionStorage.removeItem("currentUser");
                window.alert("Backup restored. You are not an admin in this backup, so you will be logged out.");
                window.location.replace("./index.html");
                return;
            }

            admin.fullName = stillAdmin.fullName;
            admin.email = stillAdmin.email;
            saveSession();

            logActivity("Imported a system backup");
            refreshAll();
            notify("Backup restored successfully.");
        };

        reader.readAsText(file);
    });

    $("resetButton").addEventListener("click", function () {

        const answer = window.prompt(
            "This deletes ALL accounts except yours, and all classes, announcements and activity.\n\nType RESET to confirm:"
        );

        if (answer !== "RESET") {

            if (answer !== null) {
                notify("Reset cancelled: you did not type RESET.", "error");
            }

            return;
        }

        const ownAccounts = readList(KEYS.accounts).filter(function (account) {
            return sameText(account.username, admin.username);
        });

        writeList(KEYS.accounts, ownAccounts);
        writeList(KEYS.classes, []);
        writeList(KEYS.announcements, []);
        writeList(KEYS.log, []);

        logActivity("Reset the whole system");
        refreshAll();
        notify("System reset completed.");
    });

    // =====================================
    // 10. MY PROFILE
    // =====================================

    function renderProfile() {
        $("welcomeTitle").textContent =
            "Welcome, " + (admin.fullName || "Admin") + "!";

        $("adminName").textContent = admin.fullName || "";
        $("adminEmail").textContent = admin.email || "";
        $("adminUsername").textContent = admin.username || "";
        $("adminRole").textContent = "Administrator";

        $("profileFullName").value = admin.fullName || "";
        $("profileEmailInput").value = admin.email || "";
    }

    $("profileForm").addEventListener("submit", function (event) {
        event.preventDefault();

        const fullName = $("profileFullName").value.trim();
        const email = $("profileEmailInput").value.trim();

        if (!fullName || !email) {
            notify("Please fill in all fields.", "error");
            return;
        }

        const accounts = readList(KEYS.accounts);

        const index = accounts.findIndex(function (account) {
            return sameText(account.username, admin.username);
        });

        if (index === -1) {
            notify("Your account could not be found.", "error");
            return;
        }

        if (isDuplicate(accounts, "", email, admin.username)) {
            notify("This email is already used by another account.", "error");
            return;
        }

        accounts[index].fullName = fullName;
        accounts[index].email = email;
        writeList(KEYS.accounts, accounts);

        admin.fullName = fullName;
        admin.email = email;
        saveSession();

        logActivity("Updated own profile details");
        refreshAll();
        notify("Profile updated.");
    });

    $("passwordForm").addEventListener("submit", function (event) {
        event.preventDefault();

        const current = $("currentPassword").value;
        const newPassword = $("newAdminPassword").value;
        const confirmPassword = $("confirmAdminPassword").value;

        const accounts = readList(KEYS.accounts);

        const index = accounts.findIndex(function (account) {
            return sameText(account.username, admin.username);
        });

        if (index === -1) {
            notify("Your account could not be found.", "error");
            return;
        }

        if (accounts[index].password !== current) {
            notify("Current password is incorrect.", "error");
            return;
        }

        if (newPassword.length < 6) {
            notify("New password must contain at least 6 characters.", "error");
            return;
        }

        if (newPassword !== confirmPassword) {
            notify("New passwords do not match.", "error");
            return;
        }

        accounts[index].password = newPassword;
        writeList(KEYS.accounts, accounts);

        logActivity("Changed own password");
        $("passwordForm").reset();
        refreshAll();
        notify("Password changed successfully.");
    });

    // =====================================
    // 11. REFRESH EVERYTHING
    // =====================================

    function refreshAll() {
        updateStatistics();
        renderUsers();
        renderClasses();
        renderAnnouncements();
        renderLog();
        renderProfile();
    }

    refreshAll();

    // =====================================
    // 12. LOGOUT
    // =====================================

    $("logoutButton").addEventListener("click", function () {
        sessionStorage.removeItem("currentUser");
        window.location.replace("./index.html");
    });
}