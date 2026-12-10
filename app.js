
const $ = id => document.getElementById(id);

// Older versions kept everything in the browser under this key.
// It is now only read once, to import existing data into the database.
const LEGACY_STORAGE_KEY = "attendease-data-v1";

const today = new Date().toLocaleDateString("en-CA");

let data = { students: [], records: {} };

let installPrompt = null;

// DATABASE API

async function api(path, options = {}) {

    const res = await fetch(path, {
        ...options,
        headers: {
            "Content-Type": "application/json",
            ...(options.headers || {})
        }
    });

    if (!res.ok) {
        let message = "Something went wrong. Please try again.";
        try {
            const body = await res.json();
            if (body && body.error) message = body.error;
        } catch {}
        throw new Error(message);
    }

    return res.status === 204 ? null : res.json();
}

async function loadData() {
    data = await api("/api/data");
}

async function importLegacyData() {

    const raw = localStorage.getItem(LEGACY_STORAGE_KEY);

    if (!raw) return;

    let legacy;

    try {
        legacy = JSON.parse(raw);
    } catch {
        localStorage.removeItem(LEGACY_STORAGE_KEY);
        return;
    }

    if (!legacy || !Array.isArray(legacy.students) || !legacy.students.length) {
        localStorage.removeItem(LEGACY_STORAGE_KEY);
        return;
    }

    const result = await api("/api/import", {
        method: "POST",
        body: JSON.stringify(legacy)
    });

    localStorage.removeItem(LEGACY_STORAGE_KEY);

    if (result.addedStudents || result.addedRecords) {
        toast(
            `Imported ${result.addedStudents} student(s) and ` +
            `${result.addedRecords} attendance record(s) from this device.`
        );
    }
}

const escapeHTML = s => String(s).replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
}[c]));

function toast(message) {
    const el = $("toast");

    el.textContent = message;
    el.classList.add("show");

    clearTimeout(toast.timer);

    toast.timer = setTimeout(() => {
        el.classList.remove("show");
    }, 2600);
}

function dateLabel(d) {
    return new Date(d + "T00:00:00").toLocaleDateString(
        undefined,
        {
            weekday: "long",
            year: "numeric",
            month: "long",
            day: "numeric"
        }
    );
}

function getRecord(date, id) {
    return (data.records[date] || {})[id] || "Not marked";
}

function allStatuses(student) {
    return Object.values(data.records)
        .map(day => day[student.id])
        .filter(Boolean);
}

function attendancePercent(student) {
    const statuses = allStatuses(student);

    const attended = statuses.filter(
        s => s === "Present" || s === "Late"
    ).length;

    const total = statuses.length;

    return total
        ? Math.round(attended / total * 100)
        : 0;
}

// DISPLAY DATA

function render() {

    const date = $("attendanceDate").value || today;

    $("todayDate").textContent = dateLabel(today);

    $("totalStudents").textContent = data.students.length;

    const statuses = data.students.map(
        s => getRecord(today, s.id)
    );

    $("presentCount").textContent =
        statuses.filter(s => s === "Present").length;

    $("absentCount").textContent =
        statuses.filter(s => s === "Absent").length;

    $("lateCount").textContent =
        statuses.filter(s => s === "Late").length;

    const rate = data.students.length
        ? Math.round(
            statuses.filter(
                s => s === "Present" || s === "Late"
            ).length / data.students.length * 100
        )
        : 0;

    $("attendanceRate").textContent = rate + "%";

    $("progressCircle").style.setProperty(
        "--rate",
        rate + "%"
    );

    // STUDENT TABLE

    const query = $("searchStudent")
        .value.trim().toLowerCase();

    $("studentTable").innerHTML = data.students
        .filter(s =>
            (s.id + " " + s.name + " " + s.section)
                .toLowerCase().includes(query)
        )
        .map(s => {

            const pct = attendancePercent(s);

            return `
                <tr>
                    <td>${escapeHTML(s.id)}</td>
                    <td>${escapeHTML(s.name)}</td>
                    <td>${escapeHTML(s.section)}</td>
                    <td>${allStatuses(s).length}</td>
                    <td>${pct}%</td>
                    <td>
                        <button class="delete-btn"
                            data-delete="${escapeHTML(s.id)}">
                            Remove
                        </button>
                    </td>
                </tr>
            `;

        }).join("") ||
        `<tr>
            <td colspan="6" class="empty-state">
                No students yet. Add a student above to get started.
            </td>
        </tr>`;

    // ATTENDANCE TABLE

    $("attendanceTable").innerHTML = data.students.map(s => {

        return `
            <tr>
                <td>${escapeHTML(s.id)}</td>
                <td>${escapeHTML(s.name)}</td>
                <td>${escapeHTML(s.section)}</td>
                <td>
                    <select class="status-select"
                        data-status="${escapeHTML(s.id)}"
                        aria-label="Attendance for ${escapeHTML(s.name)}">

                        <option
                            ${getRecord(date, s.id) === "Not marked"
                                ? "selected" : ""}
                            value="">
                            Not marked
                        </option>

                        ${["Present", "Absent", "Late"].map(v => `
                            <option
                                ${getRecord(date, s.id) === v
                                    ? "selected" : ""}>
                                ${v}
                            </option>
                        `).join("")}

                    </select>
                </td>
            </tr>
        `;

    }).join("") ||
    `<tr>
        <td colspan="4" class="empty-state">
            Add students before taking attendance.
        </td>
    </tr>`;

    // NOTIFICATIONS

    const alerts = data.students.filter(s =>
        allStatuses(s).length >= 3 &&
        attendancePercent(s) < 75
    );

    $("notificationList").innerHTML = alerts.length

        ? alerts.map(s => `
            <div class="notice">
                ⚠️ <strong>${escapeHTML(s.name)}</strong>
                (${escapeHTML(s.id)})
                has an attendance rate of
                ${attendancePercent(s)}%.
                Please monitor their attendance.
            </div>
        `).join("")

        : `
            <div class="success-note">
                ✨ No students currently meet the
                attendance alert condition.
            </div>
        `;
}

// ADD STUDENT

$("studentForm").addEventListener("submit", async e => {

    e.preventDefault();

    const form = e.target;

    const id = $("studentId").value.trim();
    const name = $("studentName").value.trim();
    const section = $("studentSection").value.trim();

    const duplicate = data.students.some(
        s => s.id.toLowerCase() === id.toLowerCase()
    );

    if (duplicate) {
        toast("That student ID is already registered.");
        return;
    }

    const button = form.querySelector("button[type=submit]");

    button.disabled = true;

    try {

        const student = await api("/api/students", {
            method: "POST",
            body: JSON.stringify({ id, name, section })
        });

        data.students.push(student);

        form.reset();

        render();

        toast("Student added successfully.");

    } catch (err) {
        toast(err.message);
    } finally {
        button.disabled = false;
    }
});

// DELETE STUDENT

$("studentTable").addEventListener("click", async e => {

    const id = e.target.dataset.delete;

    if (!id) return;

    if (!confirm("Remove this student and their attendance records?")) {
        return;
    }

    try {

        await api(
            "/api/students?id=" + encodeURIComponent(id),
            { method: "DELETE" }
        );

        data.students = data.students.filter(
            s => s.id !== id
        );

        Object.values(data.records).forEach(day => {
            delete day[id];
        });

        render();

        toast("Student removed.");

    } catch (err) {
        toast(err.message);
    }
});

// SEARCH STUDENT

$("searchStudent").addEventListener("input", render);

// RECORD ATTENDANCE

$("attendanceTable").addEventListener("change", async e => {

    const id = e.target.dataset.status;

    if (!id) return;

    const date = $("attendanceDate").value || today;

    const status = e.target.value || null;

    data.records[date] = data.records[date] || {};

    const previous = data.records[date][id];

    if (status) {
        data.records[date][id] = status;
    } else {
        delete data.records[date][id];
    }

    render();

    try {

        await api("/api/attendance", {
            method: "PUT",
            body: JSON.stringify({ studentId: id, date, status })
        });

    } catch (err) {

        if (previous) {
            data.records[date][id] = previous;
        } else {
            delete data.records[date][id];
        }

        render();

        toast("Could not save attendance: " + err.message);
    }
});

// DATE SELECTION

$("attendanceDate").value = today;

$("attendanceDate").addEventListener("change", render);

// SAVE ATTENDANCE

$("saveAttendance").addEventListener("click", async () => {

    const date = $("attendanceDate").value;

    if (!date) {
        toast("Please select a date.");
        return;
    }

    const unmarked = data.students.filter(s =>
        !getRecord(date, s.id) ||
        getRecord(date, s.id) === "Not marked"
    ).length;

    try {
        await loadData();
    } catch (err) {
        toast("Could not reach the database: " + err.message);
        return;
    }

    render();

    toast(
        unmarked
            ? `Saved. ${unmarked} student(s) are still unmarked.`
            : "Attendance saved successfully."
    );
});

// EXPORT CSV

$("exportCsv").addEventListener("click", () => {

    const date = $("attendanceDate").value || today;

    const rows = [
        ["Student ID", "Student Name", "Section", "Date", "Status"],

        ...data.students.map(s => [
            s.id,
            s.name,
            s.section,
            date,
            getRecord(date, s.id)
        ])
    ];

    const csv = rows.map(row =>
        row.map(v =>
            '"' + String(v).replace(/"/g, '""') + '"'
        ).join(",")
    ).join("\n");

    const a = document.createElement("a");

    a.href = URL.createObjectURL(
        new Blob([csv], { type: "text/csv" })
    );

    a.download = `attendease-${date}.csv`;

    a.click();

    URL.revokeObjectURL(a.href);
});

// MOBILE NAVIGATION

$("mobileMenu").addEventListener("click", () => {
    $("sidebar").classList.toggle("open");
});

document.querySelectorAll(".sidebar nav a").forEach(a => {

    a.addEventListener("click", () => {

        $("sidebar").classList.remove("open");

        document.querySelectorAll(".sidebar nav a")
            .forEach(x => x.classList.remove("active"));

        a.classList.add("active");
    });

});

// APP INSTALLATION

window.addEventListener("beforeinstallprompt", e => {

    e.preventDefault();

    installPrompt = e;

    $("installButton").hidden = false;

});

$("installButton").addEventListener("click", async () => {

    if (!installPrompt) {

        toast(
            "Use your browser menu and choose Install app or Add to Home Screen."
        );

        return;
    }

    installPrompt.prompt();

    await installPrompt.userChoice;

    installPrompt = null;

    $("installButton").hidden = true;

});

window.addEventListener("appinstalled", () => {
    toast("AttendEase was installed successfully!");
});

// OFFLINE FUNCTIONALITY

if (
    "serviceWorker" in navigator &&
    (
        location.protocol === "https:" ||
        location.hostname === "localhost"
    )
) {

    window.addEventListener("load", () => {

        navigator.serviceWorker
            .register("./service-worker.js")
            .catch(() => {
                toast("Offline setup could not be enabled.");
            });

    });

}

// INITIAL DISPLAY

render();

(async () => {

    try {
        await importLegacyData();
    } catch (err) {
        toast("Could not import data saved on this device: " + err.message);
    }

    try {
        await loadData();
        render();
    } catch (err) {
        toast("Could not load data from the database: " + err.message);
    }

})();
