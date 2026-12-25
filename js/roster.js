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

function callLinks(contacts, into) {
  contacts.forEach((c, i) => {
    if (i) into.append(" · ");
    const a = document.createElement("a");
    a.href = "tel:" + String(c.phone).replace(/[^0-9+]/g, "");
    a.textContent = c.relation + ": " + c.name + " " + c.phone;
    into.appendChild(a);
  });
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
      td.colSpan = 2;
      td.className = "empty";
      td.textContent = "No students in this class yet.";
      tr.appendChild(td);
      tbody.appendChild(tr);
      return;
    }
    d.students.forEach((s) => {
      const tr = document.createElement("tr");
      const name = document.createElement("td");
      name.textContent = s.full_name;
      const tel = document.createElement("td");
      tel.className = "wrap";
      if (s.contacts && s.contacts.length) callLinks(s.contacts, tel);
      else tel.textContent = "No contact on file";
      tr.append(name, tel);
      tbody.appendChild(tr);
    });
  } catch (e) {
    if (e.message !== "Session expired") show("Can't reach the server. Try again shortly.");
  }
}
load();
