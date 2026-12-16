requireLogin();

const $ = (id) => document.getElementById(id);
const cid = parseInt(new URLSearchParams(location.search).get("c"), 10);
if (!Number.isInteger(cid)) location.replace("manage.html?r=classes");

function show(text) {
  const m = $("msg");
  m.textContent = text;
  m.className = "msg error";
  m.hidden = false;
}

async function load() {
  try {
    const r = await apiFetch("/api/admin/classes/" + cid + "/students");
    if (!r.ok) { show("Could not load the class."); return; }
    const d = await r.json();
    $("title").textContent = d.name + " · " + d.students.length + " student(s)";
    const tbody = $("tbody");
    tbody.textContent = "";
    if (!d.students.length) {
      const tr = document.createElement("tr");
      const td = document.createElement("td");
      td.className = "empty";
      td.textContent = "No students in this class yet.";
      tr.appendChild(td);
      tbody.appendChild(tr);
      return;
    }
    d.students.forEach((s) => {
      const tr = document.createElement("tr");
      const td = document.createElement("td");
      td.textContent = s.full_name;
      tr.appendChild(td);
      tbody.appendChild(tr);
    });
  } catch (e) {
    if (e.message !== "Session expired") show("Can't reach the server. Try again shortly.");
  }
}
load();
