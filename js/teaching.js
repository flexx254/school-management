requireLogin();

const $ = (id) => document.getElementById(id);
const tid = parseInt(new URLSearchParams(location.search).get("t"), 10);
if (!Number.isInteger(tid)) location.replace("manage.html?r=teachers");

function show(text) {
  const m = $("msg");
  m.textContent = text;
  m.className = "msg error";
  m.hidden = false;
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

async function load() {
  try {
    const r = await apiFetch("/api/admin/teachers/" + tid + "/classes");
    if (!r.ok) { show("Could not load the classes."); return; }
    const d = await r.json();
    $("title").textContent = "Classes · " + d.teacher;
    const total = d.classes.reduce((n, c) => n + c.students, 0);
    $("note").textContent = d.classes.length
      ? d.classes.length + " class(es), " + total + " student(s) in total. Worked out from this teacher's assignments."
      : "No classes yet. Add an assignment under Manage → Teaching.";
    const tbody = $("tbody");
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
        link("homework.html?c=" + c.id, "Homework")
      );
      tr.appendChild(act);
      tbody.appendChild(tr);
    });
  } catch (e) {
    if (e.message !== "Session expired") show("Can't reach the server. Try again shortly.");
  }
}
load();
