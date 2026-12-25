requireLogin();

const $ = (id) => document.getElementById(id);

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

function opt(value, text) {
  const o = document.createElement("option");
  o.value = value;
  o.textContent = text;
  return o;
}

function cell(v, cls) {
  const td = document.createElement("td");
  td.textContent = String(v);
  if (cls) td.className = cls;
  return td;
}

function todayStr() {
  const d = new Date();
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}

async function loadClasses() {
  try {
    const r = await apiFetch("/api/admin/classes");
    if (!r.ok) { show(await errorText(r, "Could not load classes."), true); return; }
    const list = await r.json();
    const from = $("from");
    const to = $("to");
    from.textContent = "";
    to.textContent = "";
    list.forEach((c) => {
      from.appendChild(opt(c.id, c.name));
      to.appendChild(opt(c.id, c.name));
    });
    from.appendChild(opt("none", "Not in a class"));
    from.appendChild(opt("left", "Left school"));
    to.appendChild(opt("left", "Left school"));
    loadStudents();
  } catch (e) { fail(e); }
}

async function loadStudents() {
  $("all").checked = false;
  try {
    const c = $("from").value;
    const r = await apiFetch("/api/admin/movable?c=" + encodeURIComponent(c));
    if (!r.ok) { show(await errorText(r, "Could not load students."), true); return; }
    const rows = await r.json();
    const tbody = $("tbody");
    tbody.textContent = "";
    if (!rows.length) {
      const tr = document.createElement("tr");
      const td = document.createElement("td");
      td.colSpan = 4;
      td.className = "empty";
      td.textContent = "No students here.";
      tr.appendChild(td);
      tbody.appendChild(tr);
      return;
    }
    rows.forEach((s) => {
      const tr = document.createElement("tr");
      const box = document.createElement("td");
      const label = document.createElement("label");
      label.className = "check";
      const chk = document.createElement("input");
      chk.type = "checkbox";
      chk.value = s.id;
      chk.setAttribute("aria-label", "Select " + s.full_name);
      label.appendChild(chk);
      box.appendChild(label);
      const details = s.status === "left"
        ? "Left " + (s.left_on || "") + (s.left_reason ? " · " + s.left_reason : "")
        : "";
      tr.append(box, cell(s.admission_no), cell(s.full_name), cell(details, "wrap"));
      tbody.appendChild(tr);
    });
  } catch (e) { fail(e); }
}

function checked() {
  return Array.from(document.querySelectorAll("#tbody input[type=checkbox]:checked"))
    .map((c) => parseInt(c.value, 10));
}

async function move() {
  const ids = checked();
  if (!ids.length) { show("Tick the students to move.", true); return; }
  const to = $("to").value;
  if (to === $("from").value) { show("They are already there. Choose a different destination.", true); return; }
  const toName = $("to").options[$("to").selectedIndex].text;
  if (!confirm("Move " + ids.length + " student(s) to " + toName + "?")) return;
  const body = { ids, to };
  if (to === "left") {
    body.left_on = $("leftOn").value;
    body.left_reason = $("leftReason").value.trim();
  }
  const btn = $("moveBtn");
  btn.disabled = true;
  try {
    const r = await apiFetch("/api/admin/students/move", { method: "POST", body: JSON.stringify(body) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) { show(d.error || "Could not move them.", true); return; }
    show("Moved " + d.moved + " student(s) to " + toName + ".", false);
    loadStudents();
  } catch (e) { fail(e); }
  finally { btn.disabled = false; }
}

$("leftOn").value = todayStr();
$("from").addEventListener("change", loadStudents);
$("to").addEventListener("change", () => { $("leftFields").hidden = $("to").value !== "left"; });
$("all").addEventListener("change", () => {
  document.querySelectorAll("#tbody input[type=checkbox]").forEach((c) => { c.checked = $("all").checked; });
});
$("moveBtn").addEventListener("click", move);
loadClasses();
