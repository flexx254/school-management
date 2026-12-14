requireLogin();

const $ = (id) => document.getElementById(id);
const cid = parseInt(new URLSearchParams(location.search).get("c"), 10);
if (!Number.isInteger(cid)) location.replace("manage.html?r=classes");

const STATUS = [["present", "Present"], ["late", "Late"], ["absent", "Absent"]];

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

function emptyRow(tbody, cols, text) {
  const tr = document.createElement("tr");
  const td = document.createElement("td");
  td.colSpan = cols;
  td.className = "empty";
  td.textContent = text;
  tr.appendChild(td);
  tbody.appendChild(tr);
}

async function loadRegister() {
  const day = $("day").value;
  if (!day) return;
  try {
    const r = await apiFetch("/api/admin/classes/" + cid + "/attendance?day=" + encodeURIComponent(day));
    if (!r.ok) { show(await errorText(r, "Could not load the register."), true); return; }
    const data = await r.json();
    $("title").textContent = "Attendance · " + data.name;
    $("msg").hidden = true;
    $("taken").textContent = data.taken
      ? "A register was already taken for this day. Saving will update it."
      : "Not taken yet. Everyone starts as present.";
    const tbody = $("tbody");
    tbody.textContent = "";
    if (!data.students.length) { emptyRow(tbody, 2, "No students in this class yet."); return; }
    data.students.forEach((s) => {
      const tr = document.createElement("tr");
      const n = document.createElement("td");
      n.textContent = s.full_name;
      const c = document.createElement("td");
      const sel = document.createElement("select");
      sel.className = "search";
      sel.dataset.id = s.id;
      sel.setAttribute("aria-label", "Status for " + s.full_name);
      STATUS.forEach(([v, label]) => {
        const o = document.createElement("option");
        o.value = v;
        o.textContent = label;
        if (v === (s.status || "present")) o.selected = true;
        sel.appendChild(o);
      });
      c.appendChild(sel);
      tr.append(n, c);
      tbody.appendChild(tr);
    });
  } catch (e) { fail(e); }
}

async function saveRegister() {
  const marks = {};
  document.querySelectorAll("#tbody select").forEach((s) => { marks[s.dataset.id] = s.value; });
  if (!Object.keys(marks).length) { show("There are no students to mark.", true); return; }
  const btn = $("saveBtn");
  btn.disabled = true;
  try {
    const r = await apiFetch("/api/admin/classes/" + cid + "/attendance", {
      method: "POST", body: JSON.stringify({ day: $("day").value, marks })
    });
    if (!r.ok) { show(await errorText(r, "Could not save the register."), true); return; }
    show("Register saved.", false);
    $("taken").textContent = "A register was already taken for this day. Saving will update it.";
    loadSummary();
  } catch (e) { fail(e); }
  finally { btn.disabled = false; }
}

async function loadTerms() {
  try {
    const r = await apiFetch("/api/admin/terms");
    if (!r.ok) { show(await errorText(r, "Could not load terms."), true); return; }
    const terms = await r.json();
    const sel = $("term");
    sel.textContent = "";
    if (!terms.length) {
      $("sumNote").textContent = "An admin needs to add a term first (Manage → Terms).";
      return;
    }
    terms.forEach((t) => {
      const o = document.createElement("option");
      o.value = t.id;
      o.textContent = t.name + " (" + t.start_date + " to " + t.end_date + ")";
      sel.appendChild(o);
    });
    loadSummary();
  } catch (e) { fail(e); }
}

async function loadSummary() {
  const term = $("term").value;
  if (!term) return;
  try {
    const r = await apiFetch("/api/admin/classes/" + cid + "/attendance/summary?term=" + encodeURIComponent(term));
    if (!r.ok) { show(await errorText(r, "Could not load the summary."), true); return; }
    const d = await r.json();
    $("sumNote").textContent = d.days
      ? "Based on " + d.days + " school day(s) with a register, from " + d.start + " to " + d.end + "."
      : "No registers have been taken in this term yet.";
    const tbody = $("sumBody");
    tbody.textContent = "";
    if (!d.students.length) { emptyRow(tbody, 5, "No students in this class yet."); return; }
    d.students.forEach((s) => {
      const tr = document.createElement("tr");
      [s.full_name, s.present, s.late, s.absent].forEach((v) => {
        const td = document.createElement("td");
        td.textContent = v;
        tr.appendChild(td);
      });
      const p = document.createElement("td");
      p.className = "pct" + (s.percent !== null && s.percent < 80 ? " low" : "");
      p.textContent = s.percent === null ? "–" : s.percent + "%";
      tr.appendChild(p);
      tbody.appendChild(tr);
    });
  } catch (e) { fail(e); }
}

$("day").value = todayStr();
$("day").addEventListener("change", loadRegister);
$("saveBtn").addEventListener("click", saveRegister);
$("term").addEventListener("change", loadSummary);
loadRegister();
loadTerms();
