requireLogin();

const $ = (id) => document.getElementById(id);

// Only used to show a message. The server enforces the real rule on every route.
function myRole() {
  try {
    let p = schoolToken().split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    p += "=".repeat((4 - (p.length % 4)) % 4);
    return JSON.parse(atob(p)).role || "unknown";
  } catch (e) { return "unknown"; }
}
if (myRole() !== "admin") {
  document.getElementById("main").textContent =
    "This page is for admins. You are signed in as: " + myRole() +
    ". An admin can change your role. After that, sign out and sign in again.";
  throw new Error("Not an admin");
}

const ROLE_OPTIONS = [["admin", "Admin"], ["office", "Office"], ["teacher", "Teacher"]];
let teachers = [];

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

function cell(v) {
  const td = document.createElement("td");
  td.textContent = String(v);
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

function todayStr() {
  const d = new Date();
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}

function button(label, cls, onClick) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "btn btn-small " + cls;
  b.textContent = label;
  b.addEventListener("click", onClick);
  return b;
}

function makeSelect(options, value, label) {
  const sel = document.createElement("select");
  sel.className = "search";
  sel.setAttribute("aria-label", label);
  options.forEach(([v, t]) => {
    const o = document.createElement("option");
    o.value = v;
    o.textContent = t;
    if (String(v) === String(value)) o.selected = true;
    sel.appendChild(o);
  });
  return sel;
}

// ----- attendance by class, for one day -----
async function loadOverview() {
  const day = $("day").value;
  if (!day) return;
  try {
    const r = await apiFetch("/api/sys/overview?day=" + encodeURIComponent(day));
    if (!r.ok) { show(await errorText(r, "Could not load the overview."), true); return; }
    const d = await r.json();
    const tbody = $("ovBody");
    tbody.textContent = "";
    if (!d.classes.length) { emptyRow(tbody, 7, "No classes yet."); return; }
    d.classes.forEach((c) => {
      const tr = document.createElement("tr");
      [c.name, c.students, c.present, c.late, c.absent, c.taken ? "Taken" : "Not taken"]
        .forEach((v) => tr.appendChild(cell(v)));
      const act = document.createElement("td");
      act.className = "row-actions";
      const a = document.createElement("a");
      a.href = "attendance.html?c=" + c.id;
      a.className = "btn btn-outline btn-small";
      a.textContent = "Open";
      act.appendChild(a);
      tr.appendChild(act);
      tbody.appendChild(tr);
    });
  } catch (e) { fail(e); }
}

// ----- attendance by class, for one term -----
async function loadTerms() {
  try {
    const r = await apiFetch("/api/admin/terms");
    if (!r.ok) { show(await errorText(r, "Could not load terms."), true); return; }
    const terms = await r.json();
    const sel = $("term");
    sel.textContent = "";
    if (!terms.length) {
      $("termNote").textContent = "Add a term first (Manage → Terms).";
      return;
    }
    terms.forEach((t) => {
      const o = document.createElement("option");
      o.value = t.id;
      o.textContent = t.name + " (" + t.start_date + " to " + t.end_date + ")";
      sel.appendChild(o);
    });
    loadTermOverview();
  } catch (e) { fail(e); }
}

async function loadTermOverview() {
  const term = $("term").value;
  if (!term) return;
  try {
    const r = await apiFetch("/api/sys/term-overview?term=" + encodeURIComponent(term));
    if (!r.ok) { show(await errorText(r, "Could not load the term overview."), true); return; }
    const d = await r.json();
    $("termNote").textContent = "From " + d.start + " to " + d.end + ". Counts only days when a register was taken.";
    const tbody = $("termBody");
    tbody.textContent = "";
    if (!d.classes.length) { emptyRow(tbody, 3, "No classes yet."); return; }
    d.classes.forEach((c) => {
      const tr = document.createElement("tr");
      tr.appendChild(cell(c.name));
      tr.appendChild(cell(c.days));
      const p = cell(c.percent === null ? "–" : c.percent + "%");
      p.className = "pct" + (c.percent !== null && c.percent < 80 ? " low" : "");
      tr.appendChild(p);
      tbody.appendChild(tr);
    });
  } catch (e) { fail(e); }
}

// ----- staff accounts -----
let pwTarget = null;

async function loadStaff() {
  try {
    if (!teachers.length) {
      const tr0 = await apiFetch("/api/admin/teachers");
      teachers = tr0.ok ? await tr0.json() : [];
    }
    const r = await apiFetch("/api/sys/staff");
    if (!r.ok) { show(await errorText(r, "Could not load staff."), true); return; }
    const rows = await r.json();
    rows.sort((a, b) => (b.status === "pending") - (a.status === "pending"));
    const tbody = $("staffBody");
    tbody.textContent = "";
    const teacherOptions = [["", "Not linked"]].concat(teachers.map((t) => [t.id, t.full_name]));
    rows.forEach((s) => {
      const pending = s.status === "pending";
      const tr = document.createElement("tr");
      tr.appendChild(cell(s.email + (s.me ? " (you)" : "") + (pending ? " (waiting for approval)" : "")));
      const act = document.createElement("td");
      act.className = "row-actions";
      if (s.me) {
        tr.appendChild(cell(s.role));
        tr.appendChild(cell(s.teacher_name || "–"));
        tr.appendChild(cell((s.created_at || "").slice(0, 10)));
        act.append(button("Reset password", "btn-outline", () => openPw(s)));
      } else {
        const roleSel = makeSelect(ROLE_OPTIONS, s.role, "Role for " + s.email);
        const teacherSel = makeSelect(teacherOptions, s.teacher_id || "", "Teacher record for " + s.email);
        const c1 = document.createElement("td");
        c1.appendChild(roleSel);
        const c2 = document.createElement("td");
        c2.appendChild(teacherSel);
        tr.append(c1, c2, cell((s.created_at || "").slice(0, 10)));
        act.append(
          button(pending ? "Approve" : "Save", "btn-yellow", () => saveStaff(s, roleSel.value, teacherSel.value, pending)),
          " ",
          button("Reset password", "btn-outline", () => openPw(s)),
          " ",
          button(pending ? "Reject" : "Remove", "btn-danger", () => removeStaff(s))
        );
      }
      tr.appendChild(act);
      tbody.appendChild(tr);
    });
  } catch (e) { fail(e); }
}

async function saveStaff(s, role, teacherId, approve) {
  try {
    const body = { role, teacher_id: teacherId };
    if (approve) body.status = "active";
    const r = await apiFetch("/api/sys/staff/" + s.id, { method: "PUT", body: JSON.stringify(body) });
    if (!r.ok) { show(await errorText(r, "Could not save."), true); return; }
    show(approve ? s.email + " approved. They can sign in now." : "Saved for " + s.email + ".", false);
    loadStaff();
  } catch (e) { fail(e); }
}

async function removeStaff(s) {
  if (!confirm("Remove " + s.email + "? They will no longer be able to sign in.")) return;
  try {
    const r = await apiFetch("/api/sys/staff/" + s.id, { method: "DELETE" });
    if (!r.ok) { show(await errorText(r, "Could not remove the account."), true); return; }
    show("Account removed.", false);
    loadStaff();
  } catch (e) { fail(e); }
}

function openPw(s) {
  pwTarget = s;
  $("pwTitle").textContent = "New password for " + s.email;
  $("pw").value = "";
  $("pwForm").hidden = false;
  $("pw").focus();
}

async function savePw(e) {
  e.preventDefault();
  if (!pwTarget) return;
  try {
    const r = await apiFetch("/api/sys/staff/" + pwTarget.id + "/password", {
      method: "POST", body: JSON.stringify({ password: $("pw").value })
    });
    if (!r.ok) { show(await errorText(r, "Could not set the password."), true); return; }
    show("Password updated. They will be asked to choose their own at their next sign-in.", false);
    $("pw").value = "";
    $("pwForm").hidden = true;
    pwTarget = null;
  } catch (e2) { fail(e2); }
}

$("day").value = todayStr();
$("day").addEventListener("change", loadOverview);
$("term").addEventListener("change", loadTermOverview);
$("pwForm").addEventListener("submit", savePw);
$("pwCancel").addEventListener("click", () => { $("pwForm").hidden = true; pwTarget = null; });
loadOverview();
loadTerms();
loadStaff();
