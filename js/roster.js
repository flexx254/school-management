requireLogin();

const $ = (id) => document.getElementById(id);
const cid = parseInt(new URLSearchParams(location.search).get("c"), 10);
if (!Number.isInteger(cid)) location.replace("manage.html?r=classes");

let allStudents = [];
let enrolled = [];

function show(text, isError) {
  const m = $("msg");
  m.textContent = text;
  m.className = isError ? "msg error" : "msg";
  m.hidden = false;
}

async function errorText(r, fallback) {
  try { const d = await r.json(); return d.error || fallback; } catch (e) { return fallback; }
}

function fail(e) {
  if (e.message !== "Session expired") show("Can't reach the server. Try again shortly.", true);
}

function render() {
  const tbody = $("tbody");
  tbody.textContent = "";
  if (!enrolled.length) {
    const tr = document.createElement("tr");
    const td = document.createElement("td");
    td.colSpan = 3;
    td.className = "empty";
    td.textContent = "No students in this class yet.";
    tr.appendChild(td);
    tbody.appendChild(tr);
  }
  enrolled.forEach((s) => {
    const tr = document.createElement("tr");
    const n = document.createElement("td");
    n.textContent = s.full_name;
    const g = document.createElement("td");
    g.textContent = s.grade || "";
    const act = document.createElement("td");
    act.className = "row-actions";
    const b = document.createElement("button");
    b.type = "button";
    b.className = "btn btn-danger btn-small";
    b.textContent = "Remove";
    b.addEventListener("click", () => remove(s));
    act.appendChild(b);
    tr.append(n, g, act);
    tbody.appendChild(tr);
  });

  const picker = $("picker");
  picker.textContent = "";
  const ids = new Set(enrolled.map((s) => s.id));
  const free = allStudents.filter((s) => !ids.has(s.id));
  const first = document.createElement("option");
  first.value = "";
  first.textContent = free.length ? "Choose a student…" : "No more students to add";
  picker.appendChild(first);
  free.forEach((s) => {
    const o = document.createElement("option");
    o.value = s.id;
    o.textContent = s.full_name + (s.grade ? " (" + s.grade + ")" : "");
    picker.appendChild(o);
  });
}

async function load() {
  try {
    const [a, b] = await Promise.all([
      apiFetch("/api/admin/classes/" + cid + "/students"),
      apiFetch("/api/admin/students")
    ]);
    if (!a.ok) { show(await errorText(a, "Could not load the class."), true); return; }
    if (!b.ok) { show(await errorText(b, "Could not load students."), true); return; }
    const cls = await a.json();
    $("title").textContent = cls.name;
    enrolled = cls.students;
    allStudents = await b.json();
    render();
  } catch (e) { fail(e); }
}

async function add(e) {
  e.preventDefault();
  const id = parseInt($("picker").value, 10);
  if (!Number.isInteger(id)) { show("Choose a student first.", true); return; }
  try {
    const r = await apiFetch("/api/admin/classes/" + cid + "/students", {
      method: "POST", body: JSON.stringify({ student_id: id })
    });
    if (!r.ok) { show(await errorText(r, "Could not add the student."), true); return; }
    show("Student added.", false);
    load();
  } catch (e2) { fail(e2); }
}

async function remove(s) {
  if (!confirm("Remove " + s.full_name + " from this class?")) return;
  try {
    const r = await apiFetch("/api/admin/classes/" + cid + "/students/" + s.id, { method: "DELETE" });
    if (!r.ok) { show(await errorText(r, "Could not remove the student."), true); return; }
    show("Student removed.", false);
    load();
  } catch (e) { fail(e); }
}

$("addForm").addEventListener("submit", add);
load();
