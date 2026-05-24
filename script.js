let $ = (id) => document.getElementById(id);
let esc = (v) => {
    let el = document.createElement("div");
    el.textContent = v == null ? "" : String(v);
    return el.innerHTML;
};

let TABLE_COLSPAN = 8;

let scoreToEquivalent = {
    98: "1.0", 97: "1.1", 96: "1.1", 95: "1.2", 94: "1.2", 93: "1.2", 92: "1.3", 91: "1.4",
    90: "1.5", 89: "1.6", 88: "1.7", 87: "1.8", 86: "1.9", 85: "2.0", 84: "2.1", 83: "2.2",
    82: "2.3", 81: "2.4", 80: "2.5", 79: "2.6", 78: "2.7", 77: "2.8", 76: "2.9", 75: "3.0"
};
let equivalentToScore = Object.fromEntries(
    Object.entries(scoreToEquivalent).map(([score, equivalent]) => [equivalent, Number(score)])
);

let students = (JSON.parse(localStorage.getItem("students")) || []).map((row, i) => normalizeStudent(row, i));

function save() {
    localStorage.setItem("students", JSON.stringify(students));
}

function scoreFromEquivalent(equivalent) {
    let key = String(Number(equivalent).toFixed(1));
    return equivalentToScore[key] ?? 74;
}

function equivalentFromScore(score) {
    return scoreToEquivalent[Math.round(Number(score))] || "5.0";
}

function isValidScore(score) {
    return Number.isInteger(score) && score >= 0 && score <= 100;
}

function isValidEquivalent(equivalent) {
    let n = Number(equivalent);
    if (Number.isNaN(n) || n < 1 || n > 5) return false;
    return Math.abs(n * 10 - Math.round(n * 10)) < 0.001;
}

function isEquivalentInput(raw) {
    if (raw.includes(".")) return true;
    let n = Number(raw);
    return Number.isInteger(n) && n >= 1 && n <= 5;
}

function validateGrade(raw, termLabel) {
    let input = raw.trim();
    let rangeError = `${termLabel} grade must be between 0 and 100.`;
    if (!input) return { error: rangeError };

    if (isEquivalentInput(input)) {
        if (!isValidEquivalent(input)) return { error: rangeError };
        let equivalent = Number(input).toFixed(1);
        return { score: scoreFromEquivalent(equivalent), equivalent };
    }

    let score = Number(input);
    if (Number.isNaN(score) || !isValidScore(score)) return { error: rangeError };
    return { score, equivalent: equivalentFromScore(score) };
}

function resolveGrade(raw) {
    return validateGrade(raw, "Midterm");
}

function normalizeStudent(row, index) {
    let studentName = row.studentName ?? row.name ?? "";
    let studentId = row.studentId ?? row.id ?? "";
    let course = row.course ?? "";
    let midtermScore = row.midtermScore ?? row.midterm ?? row.percentage ?? 0;
    let finalScore = row.finalScore ?? row.final ?? row.percentage ?? 0;
    let midtermEq = row.midtermEq ?? row.midtermEquivalent ?? equivalentFromScore(midtermScore);
    let finalEq = row.finalEq ?? row.finalEquivalent ?? equivalentFromScore(finalScore);
    if (Number(midtermScore) < 75) midtermEq = "5.0";
    if (Number(finalScore) < 75) finalEq = "5.0";
    let average = (Number(midtermScore) + Number(finalScore)) / 2;
    return {
        studentName,
        studentId,
        course,
        midtermScore: Number(midtermScore),
        midtermEq,
        finalScore: Number(finalScore),
        finalEq,
        status: average >= 75 ? "PASSED" : "FAILED",
        addedAt: row.addedAt ?? index
    };
}

function averageScore(student) {
    return (student.midtermScore + student.finalScore) / 2;
}

function showGrade(score, equivalent) {
    return `${score} (${equivalent})`;
}

function averageGrade(student) {
    let score = averageScore(student);
    let scoreText = Number.isInteger(score) ? String(score) : score.toFixed(1);
    return showGrade(scoreText, equivalentFromScore(Math.round(score)));
}

function filteredStudents() {
    let query = $("searchInput").value.trim().toLowerCase();
    if (!query) return students;
    return students.filter(
        (student) =>
            student.studentName.toLowerCase().includes(query) ||
            String(student.studentId).toLowerCase().includes(query)
    );
}

function setSubtitle(count) {
    let total = students.length;
    let hasQuery = $("searchInput").value.trim();
    $("tableSubtitle").textContent =
        total === 0
            ? ""
            : !hasQuery
              ? `${total} student${total === 1 ? "" : "s"} on file`
              : count === total
                ? `${total} student${total === 1 ? "" : "s"} match your search`
                : `Showing ${count} of ${total} students`;
}

function updateDashboard() {
    let passed = students.filter((student) => student.status === "PASSED").length;
    $("totalStudents").textContent = students.length;
    $("passedStudents").textContent = passed;
    $("failedStudents").textContent = students.length - passed;
    $("exportCsvBtn").disabled = students.length === 0;
}

function displayStudents(data) {
    let table = $("studentTable");
    if (!data.length) {
        let message = students.length
            ? "No student records match your search."
            : "No student records yet. Add a student using the form above.";
        table.innerHTML = `<tr><td colspan="${TABLE_COLSPAN}">${esc(message)}</td></tr>`;
        return;
    }

    table.innerHTML = data
        .map((student) => {
            let midterm = esc(showGrade(student.midtermScore, student.midtermEq));
            let final = esc(showGrade(student.finalScore, student.finalEq));
            let average = esc(averageGrade(student));
            return `
        <tr>
            <td data-label="Name">${esc(student.studentName)}</td>
            <td data-label="ID">${esc(student.studentId)}</td>
            <td data-label="Subject">${esc(student.course)}</td>
            <td class="cell-num grade-display" data-label="Midterm">${midterm}</td>
            <td class="cell-num grade-display" data-label="Final">${final}</td>
            <td class="cell-num grade-display" data-label="Average">${average}</td>
            <td class="${student.status === "PASSED" ? "status-pass" : "status-fail"}" data-label="Status">${esc(student.status)}</td>
            <td data-label="Action"><button type="button" class="btn btn--danger" data-delete-id="${esc(student.studentId)}">Delete</button></td>
        </tr>
    `;
        })
        .join("");

    table.querySelectorAll("[data-delete-id]").forEach((btn) =>
        btn.addEventListener("click", () => deleteStudent(btn.getAttribute("data-delete-id")))
    );
}

function refresh() {
    let filtered = filteredStudents();
    setSubtitle(filtered.length);
    displayStudents(filtered);
    updateDashboard();
}

function addStudent() {
    let studentName = $("studentName").value.trim();
    let studentId = $("studentId").value.trim();
    let course = $("course").value.trim();
    let error = $("error");
    error.textContent = "";

    if (!studentName && !studentId && !course) {
        error.textContent = "All fields are required.";
        return;
    }
    if (!studentName) {
        error.textContent = "Student name is required.";
        return;
    }
    if (!studentId) {
        error.textContent = "Student ID is required.";
        return;
    }
    if (!course) {
        error.textContent = "Subject is required.";
        return;
    }

    if (!/^[A-Za-z ]+$/.test(studentName)) {
        error.textContent = "Student name must contain letters only.";
        return;
    }
    if (!/^[0-9]+(?:-[0-9]+)*$/.test(studentId)) {
        error.textContent = "Student ID must contain numbers only.";
        return;
    }

    let midterm = validateGrade($("midterm").value, "Midterm");
    if (midterm.error) {
        error.textContent = midterm.error;
        return;
    }

    let final = validateGrade($("final").value, "Finalterm");
    if (final.error) {
        error.textContent = final.error;
        return;
    }

    if (students.some((student) => student.studentId === studentId)) {
        error.textContent = "Student ID already exists.";
        return;
    }

    let average = (midterm.score + final.score) / 2;

    students.push({
        studentName,
        studentId,
        course,
        midtermScore: midterm.score,
        midtermEq: midterm.equivalent,
        finalScore: final.score,
        finalEq: final.equivalent,
        status: average >= 75 ? "PASSED" : "FAILED",
        addedAt: Date.now()
    });

    save();
    $("studentForm").reset();
    updatePreview("midterm", "midtermPreview");
    updatePreview("final", "finalPreview");
    refresh();
}

let modalLastFocus = null;

function closeModal() {
    let modal = $("deleteModal");
    modal.hidden = true;
    document.body.classList.remove("modal-open");
    $("modalActions").replaceChildren();
    if (modalLastFocus && typeof modalLastFocus.focus === "function") {
        modalLastFocus.focus();
        modalLastFocus = null;
    }
}

function openModal({ title, body, variant, actions }) {
    let modal = $("deleteModal");
    let dialog = modal.querySelector(".modal-dialog");
    modalLastFocus = document.activeElement;
    let titleEl = $("modalTitle");
    titleEl.textContent = title;
    titleEl.hidden = !title;
    $("modalBody").textContent = body;
    dialog.classList.remove("modal-dialog--error", "modal-dialog--prompt");
    dialog.classList.add(variant === "error" ? "modal-dialog--error" : "modal-dialog--prompt");

    let actionRow = $("modalActions");
    actionRow.replaceChildren();
    actions.forEach(({ label, className, onClick }) => {
        let btn = document.createElement("button");
        btn.type = "button";
        btn.className = className;
        btn.textContent = label;
        btn.addEventListener("click", onClick);
        actionRow.appendChild(btn);
    });

    modal.hidden = false;
    document.body.classList.add("modal-open");
    actionRow.querySelector("button")?.focus();
}

function showDeletePrompt(student) {
    openModal({
        title: "",
        body: "Are you sure you want to delete this student?",
        variant: "prompt",
        actions: [
            {
                label: "Cancel",
                className: "btn btn--ghost",
                onClick: closeModal
            },
            {
                label: "Delete",
                className: "btn btn--danger",
                onClick: () => confirmDeleteStudent(student.studentId)
            }
        ]
    });
}

function showModalError(message) {
    openModal({
        title: "Unable to delete",
        body: message,
        variant: "error",
        actions: [
            {
                label: "OK",
                className: "btn btn--primary",
                onClick: closeModal
            }
        ]
    });
}

function deleteStudent(studentId) {
    let student = students.find((row) => row.studentId === studentId);
    if (!student) {
        showModalError("Student record not found.");
        return;
    }
    showDeletePrompt(student);
}

function confirmDeleteStudent(studentId) {
    let existed = students.some((student) => student.studentId === studentId);
    if (!existed) {
        showModalError("Student record not found.");
        refresh();
        return;
    }
    students = students.filter((student) => student.studentId !== studentId);
    closeModal();
    save();
    refresh();
}

function selectionSort(list, compare) {
    let n = list.length;
    for (let i = 0; i < n - 1; i++) {
        let best = i;
        for (let j = i + 1; j < n; j++) {
            if (compare(list[j], list[best]) < 0) best = j;
        }
        if (best !== i) {
            let temp = list[i];
            list[i] = list[best];
            list[best] = temp;
        }
    }
}

function sortStudents(type) {
    let comparators = {
        "": (a, b) => (a.addedAt ?? 0) - (b.addedAt ?? 0),
        name: (a, b) => a.studentName.localeCompare(b.studentName),
        average: (a, b) => averageScore(b) - averageScore(a),
        midterm: (a, b) => b.midtermScore - a.midtermScore,
        final: (a, b) => b.finalScore - a.finalScore
    };
    selectionSort(students, comparators[type] || comparators[""]);
    refresh();
}

function exportWord() {
    if (!students.length) return;
    let rows = students
        .map(
            (student) => `
        <tr>
            <td>${esc(student.studentName)}</td>
            <td>${esc(student.studentId)}</td>
            <td>${esc(student.course)}</td>
            <td>${esc(showGrade(student.midtermScore, student.midtermEq))}</td>
            <td>${esc(showGrade(student.finalScore, student.finalEq))}</td>
            <td>${esc(averageGrade(student))}</td>
            <td>${esc(student.status)}</td>
        </tr>
    `
        )
        .join("");
    let doc = `<!doctype html>
<html>
<head>
    <meta charset="utf-8">
    <title>Student Records</title>
    <style>
        body { font-family: Arial, sans-serif; }
        h1 { margin: 0 0 12px; }
        table { border-collapse: collapse; width: 100%; }
        th, td { border: 1px solid #999; padding: 8px; text-align: left; }
        th { background: #f1f1f1; }
    </style>
</head>
<body>
    <h1>Student Records</h1>
    <table>
        <thead>
            <tr><th>Name</th><th>ID</th><th>Course</th><th>Midterm</th><th>Final</th><th>Average</th><th>Status</th></tr>
        </thead>
        <tbody>${rows}</tbody>
    </table>
</body>
</html>`;
    let link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob(["\ufeff", doc], { type: "application/msword;charset=utf-8;" }));
    link.download = `student-records-${new Date().toISOString().slice(0, 10)}.doc`;
    document.body.appendChild(link);
    link.click();
    URL.revokeObjectURL(link.href);
    link.remove();
}

function searchStudent() {
    closeModal();
    refresh();
}

function updatePreview(inputId, previewId) {
    let preview = $(previewId);
    let raw = $(inputId).value.trim();
    if (!raw) {
        preview.textContent = "";
        return;
    }
    let termLabel = inputId === "final" ? "Finalterm" : "Midterm";
    let result = validateGrade(raw, termLabel);
    preview.textContent = result.error ? "" : `= ${showGrade(result.score, result.equivalent)}`;
}

function wireGradeField(inputId, previewId) {
    $(inputId).addEventListener("input", () => updatePreview(inputId, previewId));
}

wireGradeField("midterm", "midtermPreview");
wireGradeField("final", "finalPreview");
$("exportCsvBtn").addEventListener("click", exportWord);
$("modalBackdrop").addEventListener("click", closeModal);
document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !$("deleteModal").hidden) closeModal();
});

students = students.map((row, i) => normalizeStudent(row, i));
save();
refresh();
