requireLogin();

// [field, label, input type, required, max length, option source, hint]
// "table" (optional) lists the columns to show in the list. "contacts" is a
// combined column built from the parent and guardian fields.
const CONFIG = {
  students: { title: "Students", noun: "student",
        table: ["admission_no", "full_name", "class_id", "contacts", "status"],
    fields: [
    ["admission_no", "Admission no.", "text", true, 20],
    ["full_name", "Full name", "text", true, 100],
    ["class_id", "Class", "select", false, 20, "classes", "They appear in this class's register and homework automatically."],
    ["father_name", "Father's name", "text", false, 100, null, "Fill in whoever applies: father, mother or a guardian. At least one name and phone number is needed, so single-parent families are fine."],
    ["father_phone", "Father's phone", "tel", false, 20],
    ["mother_name", "Mother's name", "text", false, 100],
    ["mother_phone", "Mother's phone", "tel", false, 20],
    ["guardian_name", "Guardian's name", "text", false, 100, null, "Use this when the child lives with someone other than a parent."],
    ["guardian_phone", "Guardian's phone", "tel", false, 20],
    ["email", "Email", "email", false, 254]] },
  teachers: { title: "Teachers", noun: "teacher", fields: [
    ["full_name", "Full name", "text", true, 100],
    ["account_id", "Sign-up account", "select", false, 20, "teacher-accounts", "The account they signed up with. Their email is filled in automatically."],
    ["subject_ids", "Subjects", "multi", false, 0, "subjects", "Tick every subject they teach."],
    ["phone", "Phone", "tel", false, 20]] },
  classes: { title: "Classes", noun: "class", fields: [
    ["name", "Class name", "text", true, 100],
    ["grade_id", "Grade", "select", false, 20, "grades"],
    ["teacher_id", "Class teacher", "select", false, 20, "teachers"],
    ["room", "Room", "text", false, 30], ["schedule", "Schedule", "text", false, 100]] },
  grades: { title: "Grades", noun: "grade", fields: [
    ["name", "Grade name", "text", true, 40]] },
  subjects: { title: "Subjects", noun: "subject", fields: [
    ["name", "Subject name", "text", true, 60]] },
  teaching: { title: "Teaching", noun: "assignment", fields: [
    ["teacher_id", "Teacher", "select", true, 20, "teachers"],
    ["subject_id", "Subject", "select", false, 20, "subjects", "Leave blank for all subjects (for example in lower grades)."],
    ["grade_id", "Grade", "select", true, 20, "grades"],
    ["class_id", "Class", "select", false, 20, "classes", "Leave blank for every class in the grade."]] },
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
const optionCache = {};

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

// Teachers use their own page. The server enforces this too.
function myRole() {
  try {
    let p = schoolToken().split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    p += "=".repeat((4 - (p.length % 4)) % 4);
    return JSON.parse(atob(p)).role || "";
  } catch (e) { return ""; }
}
if (myRole() === "teacher") location.replace("dashboard.html");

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

// What to show in a table cell for a field
function disp(r, f) {
  const [name, , type, required] = f;
  if (type === "multi") {
    return r[name.replace(/_ids$/, "") + "_names"] || "";
  }
  if (type === "select") {
    const v = r[name.replace(/_id$/, "") + "_name"];
    if (v) return v;
    if (res === "teaching" && !required) return name === "subject_id" ? "All subjects" : "All classes";
    return "";
  }
  return r[name] || "";
}

// Father, mother and guardian squeezed into one cell
function contactsText(r) {
  return [["Father", "father"], ["Mother", "mother"], ["Guardian", "guardian"]]
    .filter(([, p]) => r[p + "_name"] && r[p + "_phone"])
    .map(([label, p]) => label + ": " + r[p + "_name"] + " " + r[p + "_phone"])
    .join(" · ");
}

// The columns shown in the list
const fieldMap = Object.fromEntries(cfg.fields.map((f) => [f[0], f]));
const COLS = (cfg.table || cfg.fields.map((f) => f[0])).map((k) => {
  if (k === "contacts") return { label: "Parents / guardian", get: contactsText, wrap: true };
  if (k === "status") return { label: "Status", get: (r) => (r.status === "left" ? "Left school" : "Active"), wrap: false };
  return { label: fieldMap[k][1], get: (r) => disp(r, fieldMap[k]), wrap: false };
});
async function options(source) {
  if (!optionCache[source]) {
    const r = await apiFetch("/api/admin/" + source);
    optionCache[source] = r.ok ? await r.json() : [];
  }
  return optionCache[source];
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

      if (res === "students") {
    [["import.html", "Import list"], ["promote.html", "Move or promote"]].forEach(([href, label]) => {
      const a = document.createElement("a");
      a.href = href;
      a.textContent = label;
      $("tabs").appendChild(a);
    });
  }
  const tr = document.createElement("tr");
  COLS.forEach((c) => {
    const th = document.createElement("th");
    th.textContent = c.label;
    tr.appendChild(th);
  });
  tr.appendChild(document.createElement("th"));
  $("thead").appendChild(tr);
}

function link(href, label) {
  const a = document.createElement("a");
  a.href = href;
  a.className = "btn btn-outline btn-small";
  a.textContent = label;
  return a;
}

function render() {
  const q = $("search").value.trim().toLowerCase();
  const tbody = $("tbody");
  tbody.textContent = "";
  const list = rows.filter((r) =>
    !q || COLS.some((c) => String(c.get(r)).toLowerCase().includes(q)));

  if (!list.length) {
    const tr = document.createElement("tr");
    const td = document.createElement("td");
    td.colSpan = COLS.length + 1;
    td.className = "empty";
    td.textContent = rows.length ? "No matches." : "Nothing here yet. Add the first " + cfg.noun + ".";
    tr.appendChild(td);
    tbody.appendChild(tr);
    return;
  }

  list.forEach((r) => {
    const tr = document.createElement("tr");
    COLS.forEach((c) => {
      const td = document.createElement("td");
      td.textContent = c.get(r);
      if (c.wrap) td.className = "wrap";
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
      act.append(
        link("roster.html?c=" + r.id, "Students"), " ",
        link("attendance.html?c=" + r.id, "Attendance"), " ",
        link("homework.html?c=" + r.id, "Homework"), " "
      );
    }
    if (res === "teachers") {
      act.append(link("teaching.html?t=" + r.id, "Classes"), " ");
    }
        if (res === "students") {
      act.append(link("parent-access.html?s=" + r.id, "Parents"), " ");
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
  } catch (e) { fail(e); }
}

async function openForm(row) {
  try {
    editingId = row ? row.id : null;
    $("formTitle").textContent = (row ? "Edit " : "Add ") + cfg.noun;
    const box = $("fields");
    box.textContent = "";
    for (const [name, label, type, required, max, source, hint] of cfg.fields) {
      if (type === "multi") {
        const group = document.createElement("div");
        group.className = "multi";
        group.append(label);
        const list = await options(source);
        const chosen = new Set((row && row[name]) || []);
        if (!list.length) {
          const none = document.createElement("small");
          none.className = "muted";
          none.textContent = "Nothing to choose yet. Add some first.";
          group.appendChild(none);
        }
        list.forEach((o) => {
          const l = document.createElement("label");
          l.className = "check";
          const c = document.createElement("input");
          c.type = "checkbox";
          c.name = name;
          c.value = o.id;
          c.checked = chosen.has(o.id);
          l.append(c, o.name || o.full_name);
          group.appendChild(l);
        });
        if (hint) {
          const small = document.createElement("small");
          small.className = "muted";
          small.textContent = hint;
          group.appendChild(small);
        }
        box.appendChild(group);
        continue;
      }
      const wrap = document.createElement("label");
      wrap.className = "field";
      wrap.append(label + (required ? " *" : ""));
      let input;
      if (type === "select") {
        input = document.createElement("select");
        const blank = document.createElement("option");
        blank.value = "";
        blank.textContent = required ? "Choose…" : "None";
        input.appendChild(blank);
        let list = await options(source);
        // Only sign-up accounts that aren't linked to a teacher yet
        // (plus the one linked to the teacher being edited)
        if (source === "teacher-accounts") {
          list = list.filter((a) => !a.teacher_id || (row && a.teacher_id === row.id));
        }
        list.forEach((o) => {
          const opt = document.createElement("option");
          opt.value = o.id;
          opt.textContent = o.full_name || o.name ||
            (o.email + (o.status === "pending" ? " (waiting for approval)" : ""));
          if (row && row[name] === o.id) opt.selected = true;
          input.appendChild(opt);
        });
      } else {
        input = document.createElement(type === "textarea" ? "textarea" : "input");
        if (type !== "textarea") input.type = type;
        input.maxLength = max;
        input.value = row && row[name] ? row[name] : "";
      }
      input.name = name;
      wrap.appendChild(input);
      if (hint) {
        const small = document.createElement("small");
        small.className = "muted";
        small.textContent = hint;
        wrap.appendChild(small);
      }
      box.appendChild(wrap);
    }
    $("msg").hidden = true;
    $("listView").hidden = true;
    $("formView").hidden = false;
    box.querySelector("input,textarea,select").focus();
  } catch (e) { fail(e); }
}

function closeForm() {
  $("formView").hidden = true;
  $("listView").hidden = false;
}

async function save(e) {
  e.preventDefault();
  const data = {};
  for (const [name, label, type, required] of cfg.fields) {
    if (type === "multi") {
      data[name] = Array.from(
        $("fields").querySelectorAll('input[name="' + name + '"]:checked')
      ).map((c) => c.value);
      continue;
    }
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
    delete optionCache[res];
    delete optionCache["teacher-accounts"];
    closeForm();
    show("Saved.", false);
    load();
  } catch (e2) { fail(e2); }
  finally { btn.disabled = false; }
}

async function removeRow(r) {
  if (!confirm("Delete this " + cfg.noun + "? This cannot be undone.")) return;
  try {
    const resp = await apiFetch("/api/admin/" + res + "/" + r.id, { method: "DELETE" });
    if (!resp.ok) { show(await errorText(resp, "Could not delete."), true); return; }
    delete optionCache[res];
    delete optionCache["teacher-accounts"];
    show("Deleted.", false);
    load();
  } catch (e) { fail(e); }
}

buildTabs();
$("search").addEventListener("input", render);
$("addBtn").addEventListener("click", () => openForm(null));
$("cancelBtn").addEventListener("click", closeForm);
$("form").addEventListener("submit", save);
load();
