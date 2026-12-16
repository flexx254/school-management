requireLogin();

const $ = (id) => document.getElementById(id);
const cid = parseInt(new URLSearchParams(location.search).get("c"), 10);
if (!Number.isInteger(cid)) location.replace("manage.html?r=classes");

let marking = null;
let boxes = [];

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

function todayStr() {
  const d = new Date();
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}

function cell(v, cls) {
  const td = document.createElement("td");
  td.textContent = String(v);
  if (cls) td.className = cls;
  return td;
}

function emptyRow(tbody, cols, text) {
  const tr = document.createElement("tr");
  const td = document.createElement("td");
  td.colSpan = cols;
  td.className = "empty";
  td.textContent = text;
  tr.appendChild(td);
  tbody.appendChild(tr);
}

function button(label, cls, onClick) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "btn btn-small " + cls;
  b.textContent = label;
  b.addEventListener("click", onClick);
  return b;
}

// ----- subjects for the dropdown -----
async function loadSubjects() {
  try {
    const r = await apiFetch("/api/admin/subjects");
    if (!r.ok) { show(await errorText(r, "Could not load subjects."), true); return; }
    const list = await r.json();
    const sel = $("subject");
    sel.textContent = "";
    const first = document.createElement("option");
    first.value = "";
    first.textContent = list.length ? "Choose a subject…" : "Add subjects first (Manage → Subjects)";
    sel.appendChild(first);
    list.forEach((s) => {
      const o = document.createElement("option");
      o.value = s.name;
      o.textContent = s.name;
      sel.appendChild(o);
    });
  } catch (e) { fail(e); }
}

// ----- diary -----
async function loadDiary() {
  try {
    const r = await apiFetch("/api/admin/classes/" + cid + "/homework");
    if (!r.ok) { show(await errorText(r, "Could not load the diary."), true); return; }
    const d = await r.json();
    $("title").textContent = "Homework diary · " + d.name;
    const tbody = $("diaryBody");
    tbody.textContent = "";
    if (!d.homework.length) { emptyRow(tbody, 6, "No homework set yet."); return; }
    d.homework.forEach((h) => {
      const tr = document.createElement("tr");
      tr.appendChild(cell(h.due_on));
      tr.appendChild(cell(h.subject, "wrap"));
      const book = [h.textbook, h.pages ? "p. " + h.pages : ""].filter(Boolean).join(", ");
      tr.appendChild(cell(book || "–", "wrap"));
      tr.appendChild(cell(h.task || "–", "wrap"));
      tr.appendChild(cell(h.total ? h.done + " of " + h.total + " (" + h.percent + "%)" : "–"));
      const act = document.createElement("td");
      act.className = "row-actions";
      act.append(
        button("Mark", "btn-outline", () => openMark(h)),
        " ",
        button("Delete", "btn-danger", () => removeHw(h))
      );
      tr.appendChild(act);
      tbody.appendChild(tr);
    });
  } catch (e) { fail(e); }
}

async function loadSummary() {
  try {
    const r = await apiFetch("/api/admin/classes/" + cid + "/homework/summary");
    if (!r.ok) { show(await errorText(r, "Could not load the summary."), true); return; }
    const d = await r.json();
    $("sumNote").textContent = d.total
      ? "Out of " + d.total + " piece(s) of homework set for this class."
      : "No homework has been set yet.";
    const tbody = $("sumBody");
    tbody.textContent = "";
    if (!d.students.length) { emptyRow(tbody, 3, "No students in this class yet."); return; }
    d.students.forEach((s) => {
      const tr = document.createElement("tr");
      tr.appendChild(cell(s.full_name));
      tr.appendChild(cell(s.done + " of " + s.total));
      tr.appendChild(cell(
        s.percent === null ? "–" : s.percent + "%",
        "pct" + (s.percent !== null && s.percent < 60 ? " low" : "")
      ));
      tbody.appendChild(tr);
    });
  } catch (e) { fail(e); }
}

// ----- set homework -----
async function addHomework(e) {
  e.preventDefault();
  const body = {
    subject: $("subject").value.trim(),
    textbook: $("textbook").value.trim(),
    pages: $("pages").value.trim(),
    task: $("task").value.trim(),
    due_on: $("due").value,
    assigned_on: todayStr()
  };
  if (!body.subject) { show("Choose a subject.", true); return; }
  if (!body.due_on) { show("Choose a due date.", true); return; }
  const btn = $("addBtn");
  btn.disabled = true;
  try {
    const r = await apiFetch("/api/admin/classes/" + cid + "/homework", {
      method: "POST", body: JSON.stringify(body)
    });
    if (!r.ok) { show(await errorText(r, "Could not add the homework."), true); return; }
    $("hwForm").reset();
    show("Homework added to the diary.", false);
    loadDiary();
    loadSummary();
  } catch (e2) { fail(e2); }
  finally { btn.disabled = false; }
}

async function removeHw(h) {
  if (!confirm("Delete this homework and its records?")) return;
  try {
    const r = await apiFetch("/api/admin/homework/" + h.id, { method: "DELETE" });
    if (!r.ok) { show(await errorText(r, "Could not delete the homework."), true); return; }
    show("Homework deleted.", false);
    $("markView").hidden = true;
    loadDiary();
    loadSummary();
  } catch (e) { fail(e); }
}

// ----- mark who did it -----
async function openMark(h) {
  try {
    const r = await apiFetch("/api/admin/homework/" + h.id);
    if (!r.ok) { show(await errorText(r, "Could not load the class."), true); return; }
    const d = await r.json();
    marking = h.id;
    $("markTitle").textContent = "Who did it: " + d.homework.subject + " (due " + d.homework.due_on + ")";
    const tbody = $("markBody");
    tbody.textContent = "";
    boxes = [];
    if (!d.students.length) emptyRow(tbody, 2, "No students in this class yet.");
    d.students.forEach((s) => {
      const tr = document.createElement("tr");
      tr.appendChild(cell(s.full_name));
      const td = document.createElement("td");
      const label = document.createElement("label");
      label.className = "check";
      const chk = document.createElement("input");
      chk.type = "checkbox";
      chk.checked = s.done;
      label.append(chk, "Done");
      td.appendChild(label);
      tr.appendChild(td);
      tbody.appendChild(tr);
      boxes.push({ id: s.id, chk });
    });
    $("markView").hidden = false;
    $("markView").scrollIntoView();
  } catch (e) { fail(e); }
}

async function saveMark() {
  if (!marking || !boxes.length) { show("There are no students to mark.", true); return; }
  const marks = {};
  boxes.forEach((b) => { marks[b.id] = b.chk.checked; });
  const btn = $("markSave");
  btn.disabled = true;
  try {
    const r = await apiFetch("/api/admin/homework/" + marking + "/status", {
      method: "POST", body: JSON.stringify({ marks })
    });
    if (!r.ok) { show(await errorText(r, "Could not save."), true); return; }
    show("Saved.", false);
    $("markView").hidden = true;
    loadDiary();
    loadSummary();
  } catch (e) { fail(e); }
  finally { btn.disabled = false; }
}

$("hwForm").addEventListener("submit", addHomework);
$("markSave").addEventListener("click", saveMark);
$("markClose").addEventListener("click", () => { $("markView").hidden = true; });
loadSubjects();
loadDiary();
loadSummary();
