requireLogin();

const $ = (id) => document.getElementById(id);
const cid = parseInt(new URLSearchParams(location.search).get("c"), 10);
if (!Number.isInteger(cid)) location.replace("manage.html?r=classes");

const STATUS = [["present", "Present"], ["late", "Late"], ["absent", "Absent"]];
let refs = [];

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

function cell(v, cls) {
  const td = document.createElement("td");
  td.textContent = String(v);
  if (cls) td.className = cls;
  return td;
}

// ----- register -----
function syncRow(ref) {
  const st = ref.sel.value;
  ref.reason.hidden = st === "present";
  ref.permWrap.hidden = st !== "absent";
  ref.callBox.hidden = st === "present";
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
    refs = [];
    if (!data.students.length) { emptyRow(tbody, 3, "No students in this class yet."); return; }
    data.students.forEach((s) => {
      const tr = document.createElement("tr");
            const nameCell = cell(s.full_name, "wrap");
      const callBox = document.createElement("div");
      callBox.className = "callbox";
      (s.contacts || []).forEach((c, i) => {
        if (i) callBox.append(" · ");
        const a = document.createElement("a");
        a.href = "tel:" + String(c.phone).replace(/[^0-9+]/g, "");
        a.textContent = c.relation + ": " + c.name + " " + c.phone;
        callBox.appendChild(a);
      });
      nameCell.appendChild(callBox);
      tr.appendChild(nameCell);

      const c1 = document.createElement("td");
      const sel = document.createElement("select");
      sel.className = "search";
      sel.setAttribute("aria-label", "Status for " + s.full_name);
      STATUS.forEach(([v, label]) => {
        const o = document.createElement("option");
        o.value = v;
        o.textContent = label;
        if (v === (s.status || "present")) o.selected = true;
        sel.appendChild(o);
      });
      c1.appendChild(sel);

      const c2 = document.createElement("td");
      c2.className = "wrap";
      const reason = document.createElement("input");
      reason.type = "text";
      reason.className = "search";
      reason.maxLength = 200;
      reason.placeholder = "Reason (e.g. sick, family event)";
      reason.setAttribute("aria-label", "Reason for " + s.full_name);
      reason.value = s.reason || "";
      const permWrap = document.createElement("label");
      permWrap.className = "check";
      const chk = document.createElement("input");
      chk.type = "checkbox";
      chk.checked = !!s.excused;
      permWrap.append(chk, "Permission granted");
      c2.append(reason, permWrap);

            const ref = { id: s.id, sel, reason, chk, permWrap, callBox };
      sel.addEventListener("change", () => syncRow(ref));
      syncRow(ref);
      refs.push(ref);
      tr.append(c1, c2);
      tbody.appendChild(tr);
    });
  } catch (e) { fail(e); }
}

async function saveRegister() {
  if (!refs.length) { show("There are no students to mark.", true); return; }
  const marks = {};
  refs.forEach((x) => {
    marks[x.id] = { status: x.sel.value, reason: x.reason.value.trim(), excused: x.chk.checked };
  });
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

// ----- term summary and absence log -----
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
    if (!d.students.length) emptyRow(tbody, 6, "No students in this class yet.");
    d.students.forEach((s) => {
      const tr = document.createElement("tr");
      [s.full_name, s.present, s.late, s.absent, s.excused].forEach((v) => tr.appendChild(cell(v)));
      tr.appendChild(cell(
        s.percent === null ? "–" : s.percent + "%",
        "pct" + (s.percent !== null && s.percent < 80 ? " low" : "")
      ));
      tbody.appendChild(tr);
    });
  } catch (e) { fail(e); }
  loadAbsences(term);
}

async function loadAbsences(term) {
  try {
    const r = await apiFetch("/api/admin/classes/" + cid + "/attendance/absences?term=" + encodeURIComponent(term));
    if (!r.ok) { show(await errorText(r, "Could not load the absence log."), true); return; }
    const list = await r.json();
    const tbody = $("absBody");
    tbody.textContent = "";
    if (!list.length) { emptyRow(tbody, 4, "No absences in this term."); return; }
    list.forEach((a) => {
      const tr = document.createElement("tr");
      tr.appendChild(cell(a.day));
      tr.appendChild(cell(a.student));
      tr.appendChild(cell(a.excused ? "Granted" : "Not granted"));
      tr.appendChild(cell(a.reason || "No reason given", "wrap"));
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
