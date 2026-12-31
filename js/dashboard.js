requireLogin();

const $ = (id) => document.getElementById(id);
const LABELS = [
  ["students", "Students"],
  ["teachers", "Teachers"],
  ["classes", "Classes"],
  ["news", "News posts"]
];

function card(href, big, label) {
  const a = document.createElement("a");
  a.className = "stat";
  a.href = href;
  const b = document.createElement("b");
  b.textContent = big;
  const s = document.createElement("span");
  s.textContent = label;
  a.append(b, s);
  return a;
}

function cell(v, cls) {
  const td = document.createElement("td");
  td.textContent = String(v);
  if (cls) td.className = cls;
  return td;
}

function link(href, label) {
  const a = document.createElement("a");
  a.href = href;
  a.className = "btn btn-outline btn-small";
  a.textContent = label;
  return a;
}

function problem(text) {
  const m = $("msg");
  m.textContent = text;
  m.hidden = false;
}

async function loadStaffView(role) {
  const r = await apiFetch("/api/stats");
  if (!r.ok) throw new Error("Request failed");
  const data = await r.json();
  const box = $("stats");
  box.textContent = "";
  LABELS.forEach(([key, label]) => {
    box.appendChild(card("manage.html?r=" + key, data[key], label));
  });
  if (role === "admin") box.appendChild(card("admin.html", "Admin", "Attendance and staff"));
  if (role === "admin") box.appendChild(card("fees.html", "Fees", "Charges and payments"));
  if (role === "admin") box.appendChild(card("fee-structure.html", "Fee structure", "Fees available each term"));
    box.appendChild(card("reports.html", "Report cards", "Marks and CBC reports"));
  if (role === "admin") box.appendChild(card("report-setup.html", "Report setup", "CBC levels and learning areas"));
}

async function loadTeacherView(info) {
  $("title").textContent = info.teacher ? "My classes · " + info.teacher : "My classes";
  $("stats").hidden = true;
  const r = await apiFetch("/api/me/classes");
  if (!r.ok) throw new Error("Request failed");
  const d = await r.json();
  if (!info.linked) {
    $("intro").textContent = "Your account isn't linked to a teacher record yet. Ask an admin to link it.";
    return;
  }
  if (!d.classes.length) {
    $("intro").textContent = "You have no classes yet. Ask an admin to add your teaching assignments.";
    return;
  }
  const total = d.classes.reduce((n, c) => n + c.students, 0);
  $("intro").textContent = d.classes.length + " class(es), " + total + " student(s) in total.";
  const tbody = $("myBody");
  tbody.textContent = "";
  d.classes.forEach((c) => {
    const tr = document.createElement("tr");
    tr.appendChild(cell(c.name));
    tr.appendChild(cell(c.subjects.join(", "), "wrap"));
    tr.appendChild(cell(c.students));
    const act = document.createElement("td");
    act.className = "row-actions";
        act.append(
      link("roster.html?c=" + c.id, "Students"), " ",
      link("attendance.html?c=" + c.id, "Attendance"), " ",
      link("homework.html?c=" + c.id, "Homework"), " ",
      link("reports.html?c=" + c.id, "Report cards")
    );
    tr.appendChild(act);
    tbody.appendChild(tr);
  });
  $("mySection").hidden = false;
}

async function load() {
  try {
    const me = await apiFetch("/api/me");
    if (!me.ok) throw new Error("Request failed");
    const info = await me.json();
    if (info.role === "teacher") await loadTeacherView(info);
    else await loadStaffView(info.role);
  } catch (e) {
    if (e.message !== "Session expired") {
      $("stats").hidden = true;
      problem("Could not load this page. Try again shortly.");
    }
  }
}
load();
