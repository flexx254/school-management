requireLogin();

const $ = (id) => document.getElementById(id);
const sid = parseInt(new URLSearchParams(location.search).get("s"), 10);
if (!Number.isInteger(sid)) location.replace("manage.html?r=students");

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

function button(label, cls, onClick) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "btn btn-small " + cls;
  b.textContent = label;
  b.addEventListener("click", onClick);
  return b;
}

function showCode(code, note) {
  $("codeText").textContent = code;
  $("codeNote").textContent = note;
  $("codeBox").hidden = false;
  $("msg").hidden = true;
}

async function load() {
  try {
    const r = await apiFetch("/api/admin/students/" + sid + "/parents");
    if (!r.ok) { show(await errorText(r, "Could not load."), true); return; }
    const d = await r.json();
    $("title").textContent = "Parent access · " + d.student.full_name + " (" + d.student.admission_no + ")";

    const cb = $("contactBody");
    cb.textContent = "";
    if (!d.contacts.length) emptyRow(cb, 3, "No parent or guardian phone numbers on file. Add them on the student first.");
    d.contacts.forEach((c) => {
      const tr = document.createElement("tr");
      tr.append(cell(c.relation), cell(c.name), cell(c.phone));
      cb.appendChild(tr);
    });

    const pb = $("parentBody");
    pb.textContent = "";
    if (!d.parents.length) emptyRow(pb, 4, "No parent has registered yet.");
    d.parents.forEach((p) => {
      const tr = document.createElement("tr");
      tr.append(cell(p.name || "–"), cell(p.phone), cell(p.relation || "–"));
      const act = document.createElement("td");
      act.className = "row-actions";
      act.append(
        button("Reset password", "btn-outline", () => resetParent(p)),
        " ",
        button("Remove", "btn-danger", () => removeParent(p))
      );
      tr.appendChild(act);
      pb.appendChild(tr);
    });
  } catch (e) { fail(e); }
}

async function createCode() {
  const btn = $("codeBtn");
  btn.disabled = true;
  try {
    const r = await apiFetch("/api/admin/students/" + sid + "/invite", { method: "POST" });
    if (!r.ok) { show(await errorText(r, "Could not create a code."), true); return; }
    const d = await r.json();
    showCode(d.code, "Registration code. Valid until " + d.expires + ". Shown once.");
  } catch (e) { fail(e); }
  finally { btn.disabled = false; }
}

async function resetParent(p) {
  if (!confirm("Create a password reset code for " + (p.name || p.phone) + "? Their current password keeps working until they use it.")) return;
  try {
    const r = await apiFetch("/api/admin/students/" + sid + "/parents/" + p.id + "/reset", { method: "POST" });
    if (!r.ok) { show(await errorText(r, "Could not create a reset code."), true); return; }
    const d = await r.json();
    showCode(d.code, "Password reset code for " + (p.name || p.phone) + ". Valid for " + d.hours + " hours. They use it on the Reset password page. Shown once.");
  } catch (e) { fail(e); }
}

async function removeParent(p) {
  if (!confirm("Remove " + (p.name || p.phone) + " from this child? They will lose access to this child's records.")) return;
  try {
    const r = await apiFetch("/api/admin/students/" + sid + "/parents/" + p.id, { method: "DELETE" });
    if (!r.ok) { show(await errorText(r, "Could not remove."), true); return; }
    show("Removed.", false);
    load();
  } catch (e) { fail(e); }
}

$("codeBtn").addEventListener("click", createCode);
load();
