requireLogin();

// [field, label, input type, required, max length]
const CONFIG = {
  students: { title: "Students", noun: "student", fields: [
    ["full_name", "Full name", "text", true, 100], ["grade", "Grade", "text", false, 20],
    ["guardian_phone", "Guardian phone", "tel", false, 20], ["email", "Email", "email", false, 254]] },
  teachers: { title: "Teachers", noun: "teacher", fields: [
    ["full_name", "Full name", "text", true, 100], ["subject", "Subject", "text", false, 60],
    ["email", "Email", "email", false, 254], ["phone", "Phone", "tel", false, 20]] },
  classes: { title: "Classes", noun: "class", fields: [
    ["name", "Class name", "text", true, 100], ["teacher", "Teacher", "text", false, 100],
    ["room", "Room", "text", false, 30], ["schedule", "Schedule", "text", false, 100]] },
  news: { title: "News", noun: "post", fields: [
    ["title", "Title", "text", true, 150], ["body", "Body", "textarea", false, 2000]] },
  terms: { title: "Terms", noun: "term", fields: [
    ["name", "Term name", "text", true, 60], ["start_date", "Opening day", "date", true, 10],
    ["end_date", "Closing day", "date", true, 10]] }
};

const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
let res = new URLSearchParams(location.search).get("r");
if (!has(CONFIG, res)) res = "students";
const cfg = CONFIG[res];
let rows = [];
let editingId = null;

const $ = (id) => document.getElementById(id);

// Only used to hide the Delete button. The server enforces the rule.
function isAdmin() {
  try {
    let p = schoolToken().split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    p += "=".repeat((4 - (p.length % 4)) % 4);
    return JSON.parse(atob(p)).role === "admin";
  } catch (e) { return false; }
}
const admin = isAdmin();

function show(text, isError) {
  const m = $("msg");
  m.textContent = text;
  m.className = isError ? "msg error" : "msg";
  m.hidden = false;
}

async function errorText(r, fallback) {
  try { const d = await r.json(); return d.error || fallback; } catch (e) { return fallback; }
}

function buildTabs() {
  $("title").textContent = cfg.title;
  $("addBtn").textContent = "Add " + cfg.noun;
  Object.keys(CONFIG).forEach((k) => {
    const a = document.createElement("a");
    a.href = "manage.html?r=" + k;
    a.textContent = CONFIG[k].title;
    if (k === res) a.className = "active";
    $("tabs").appendChild(a);
  });
  const tr = document.createElement("tr");
  cfg.fields.forEach((f) => {
    const th = document.createElement("th");
    th.textContent = f[1];
    tr.appendChild(th);
  });
  tr.appendChild(document.createElement("th"));
  $("thead").appendChild(tr);
}

function render() {
  const q = $("search").value.trim().toLowerCase();
  const tbody = $("tbody");
  tbody.textContent = "";
  const list = rows.filter((r) =>
    !q || cfg.fields.some((f) => String(r[f[0]] || "").toLowerCase().includes(q)));

  if (!list.length) {
    const tr = document.createElement("tr");
    const td = document.createElement("td");
    td.colSpan = cfg.fields.length + 1;
    td.className = "empty";
    td.textContent = rows.length ? "No matches." : "Nothing here yet. Add the first " + cfg.noun + ".";
    tr.appendChild(td);
    tbody.appendChild(tr);
    return;
  }

  list.forEach((r) => {
    const tr = document.createElement("tr");
    cfg.fields.forEach((f) => {
      const td = document.createElement("td");
      td.textContent = r[f[0]] || "";
      tr.appendChild(td);
    });
    const act = document.createElement("td");
    act.className = "row-actions";
    const edit = document.createElement("button");
    edit.type = "button";
    edit.className = "btn btn-outline btn-small";
    edit.textContent = "Edit";
    edit.addEventListener("click", () => openForm(r));
    if (res === "classes") {
      const ro = document.createElement("a");
      ro.href = "roster.html?c=" + r.id;
      ro.className = "btn btn-outline btn-small";
      ro.textContent = "Students";
      const at = document.createElement("a");
      at.href = "attendance.html?c=" + r.id;
      at.className = "btn btn-outline btn-small";
      at.textContent = "Attendance";
      const hw = document.createElement("a");
      hw.href = "homework.html?c=" + r.id;
      hw.className = "btn btn-outline btn-small";
      hw.textContent = "Homework";
      act.append(ro, " ", at, " ", hw, " ");
    }
    act.appendChild(edit);
    if (admin) {
      const del = document.createElement("button");
      del.type = "button";
      del.className = "btn btn-danger btn-small";
      del.textContent = "Delete";
      del.addEventListener("click", () => removeRow(r));
      act.append(" ", del);
    }
    tr.appendChild(act);
    tbody.appendChild(tr);
  });
}

async function load() {
  try {
    const r = await apiFetch("/api/admin/" + res);
    if (!r.ok) { show(await errorText(r, "Could not load records."), true); return; }
    rows = await r.json();
    render();
  } catch (e) {
    if (e.message !== "Session expired") show("Can't reach the server. Try again shortly.", true);
  }
}

function openForm(row) {
  editingId = row ? row.id : null;
  $("formTitle").textContent = (row ? "Edit " : "Add ") + cfg.noun;
  const box = $("fields");
  box.textContent = "";
  cfg.fields.forEach(([name, label, type, required, max]) => {
    const wrap = document.createElement("label");
    wrap.className = "field";
    wrap.append(label + (required ? " *" : ""));
    const input = document.createElement(type === "textarea" ? "textarea" : "input");
    if (type !== "textarea") input.type = type;
    input.name = name;
    input.maxLength = max;
    input.value = row && row[name] ? row[name] : "";
    wrap.appendChild(input);
    box.appendChild(wrap);
  });
  $("msg").hidden = true;
  $("listView").hidden = true;
  $("formView").hidden = false;
  box.querySelector("input,textarea").focus();
}

function closeForm() {
  $("formView").hidden = true;
  $("listView").hidden = false;
}

async function save(e) {
  e.preventDefault();
  const data = {};
  for (const [name, label, , required] of cfg.fields) {
    const v = $("fields").querySelector('[name="' + name + '"]').value.trim();
    if (required && !v) { show(label + " is required.", true); return; }
    data[name] = v;
  }
  const btn = $("saveBtn");
  btn.disabled = true;
  try {
    const path = "/api/admin/" + res + (editingId ? "/" + editingId : "");
    const r = await apiFetch(path, { method: editingId ? "PUT" : "POST", body: JSON.stringify(data) });
    if (!r.ok) { show(await errorText(r, "Could not save."), true); return; }
    closeForm();
    show("Saved.", false);
    load();
  } catch (e2) {
    if (e2.message !== "Session expired") show("Can't reach the server. Try again shortly.", true);
  } finally {
    btn.disabled = false;
  }
}

async function removeRow(r) {
  if (!confirm("Delete this " + cfg.noun + "? This cannot be undone.")) return;
  try {
    const resp = await apiFetch("/api/admin/" + res + "/" + r.id, { method: "DELETE" });
    if (!resp.ok) { show(await errorText(resp, "Could not delete."), true); return; }
    show("Deleted.", false);
    load();
  } catch (e) {
    if (e.message !== "Session expired") show("Can't reach the server. Try again shortly.", true);
  }
}

buildTabs();
$("search").addEventListener("input", render);
$("addBtn").addEventListener("click", () => openForm(null));
$("cancelBtn").addEventListener("click", closeForm);
$("form").addEventListener("submit", save);
load();
