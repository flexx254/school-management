requireLogin();

const $ = (id) => document.getElementById(id);
const KSH = (n) => "KSh " + Number(n || 0).toLocaleString("en-KE");
let classes = [];

// Teachers have their own page. The server decides who may use fees.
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

function fillTarget() {
  const c = classes.find((x) => String(x.id) === $("cls").value);
  const sel = $("target");
  sel.textContent = "";
  if (!c) return;
  sel.appendChild(opt("c:" + c.id, "Everyone in " + c.name));
  if (c.grade_id) sel.appendChild(opt("g:" + c.grade_id, "Everyone in " + (c.grade_name || "this grade")));
}

async function loadStructure() {
  const sel = $("fee");
  sel.textContent = "";
  $("feeNote").textContent = "";
  try {
    const r = await apiFetch("/api/admin/fees/structure?term=" + encodeURIComponent($("term").value));
    if (!r.ok) { show(await errorText(r, "Could not load the fee structure."), true); return; }
    const d = await r.json();
    if (!d.items.length) {
      $("feeNote").textContent = "There is no fee structure for this term yet. Set it up first.";
      $("chargeBtn").disabled = true;
      return;
    }
    $("chargeBtn").disabled = false;
    sel.appendChild(opt("all", "All compulsory fees (the whole structure)"));
    d.items.forEach((e) => {
      sel.appendChild(opt(e.id,
        e.category + " · " + KSH(e.amount) + (e.grade_id ? " · " + e.grade_name : "") +
        (e.kind === "optional" ? " · optional" : "")));
    });
  } catch (e) { fail(e); }
}

async function loadSummary() {
  const term = $("term").value;
  const cls = $("cls").value;
  if (!term || !cls) return;
  try {
    const r = await apiFetch("/api/admin/fees/summary?term=" + encodeURIComponent(term) + "&class=" + encodeURIComponent(cls));
    if (!r.ok) { show(await errorText(r, "Could not load the statement."), true); return; }
    const d = await r.json();
    $("msg").hidden = true;
    const tbody = $("tbody");
    tbody.textContent = "";
    $("tfoot").textContent = "";
    $("note").textContent = d.students.length + " student(s). Arrears b/f is what is still owed from earlier terms.";
    if (!d.students.length) {
      const tr = document.createElement("tr");
      const td = document.createElement("td");
      td.colSpan = 7;
      td.className = "empty";
      td.textContent = "No students in this class.";
      tr.appendChild(td);
      tbody.appendChild(tr);
      return;
    }
    d.students.forEach((s) => {
      const tr = document.createElement("tr");
      tr.appendChild(cell(s.full_name + " (" + s.admission_no + ")", "wrap"));
      tr.appendChild(cell(KSH(s.total), "num"));
      tr.appendChild(cell(KSH(s.paid), "num"));
      tr.appendChild(cell(KSH(s.balance), "num"));
      tr.appendChild(cell(KSH(s.previous), "num"));
      tr.appendChild(cell(KSH(s.due), "num" + (s.due > 0 ? " due" : "")));
      const act = document.createElement("td");
      act.className = "row-actions";
      const a = document.createElement("a");
      a.href = "fee-student.html?s=" + s.id + "&t=" + encodeURIComponent(term);
      a.className = "btn btn-outline btn-small";
      a.textContent = "Open";
      act.appendChild(a);
      tr.appendChild(act);
      tbody.appendChild(tr);
    });
    const t = d.totals;
    const tr = document.createElement("tr");
    tr.appendChild(cell("Class total"));
    [t.total, t.paid, t.balance, t.previous, t.due].forEach((v) => tr.appendChild(cell(KSH(v), "num")));
    tr.appendChild(cell(""));
    $("tfoot").appendChild(tr);
  } catch (e) { fail(e); }
}

async function init() {
  try {
    const [t, c] = await Promise.all([apiFetch("/api/admin/terms"), apiFetch("/api/admin/classes")]);
    if (!t.ok) { show(await errorText(t, "Could not load terms."), true); return; }
    if (!c.ok) { show(await errorText(c, "Could not load classes."), true); return; }
    const terms = await t.json();
    classes = await c.json();
    if (!terms.length) { show("Add a term first (Manage → Terms).", true); return; }
    if (!classes.length) { show("Add classes first (Manage → Classes).", true); return; }
    const today = new Date().toISOString().slice(0, 10);
    terms.forEach((x) => $("term").appendChild(opt(x.id, x.name)));
    const cur = terms.find((x) => x.start_date <= today && today <= x.end_date);
    $("term").value = (cur || terms[0]).id;
    classes.forEach((x) => $("cls").appendChild(opt(x.id, x.name)));
    fillTarget();
    loadStructure();
    loadSummary();
  } catch (e) { fail(e); }
}

$("term").addEventListener("change", () => { loadStructure(); loadSummary(); });
$("cls").addEventListener("change", () => { fillTarget(); loadSummary(); });

$("chargeForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const fee = $("fee").value;
  const target = $("target").value;
  if (!fee) { show("Choose a fee.", true); return; }
  const body = { term_id: $("term").value };
  if (target.startsWith("c:")) body.class_id = target.slice(2);
  else body.grade_id = target.slice(2);
  const all = fee === "all";
  if (!all) body.structure_id = fee;
  const what = $("fee").options[$("fee").selectedIndex].text;
  const who = $("target").options[$("target").selectedIndex].text;
  if (!confirm("Charge " + what + " to: " + who + "?")) return;
  $("chargeBtn").disabled = true;
  try {
    const r = await apiFetch(all ? "/api/admin/fees/apply" : "/api/admin/fees/charge", { method: "POST", body: JSON.stringify(body) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) { show(d.error || "Could not charge the fees.", true); return; }
    let text = "Added " + d.created + " fee line(s).";
    if (d.skipped) text += " " + d.skipped + " student(s) already had it.";
    if (d.other_grade) text += " " + d.other_grade + " student(s) skipped because the fee is for a different grade.";
    show(text, false);
    loadSummary();
  } catch (e2) { fail(e2); }
  finally { $("chargeBtn").disabled = false; }
});

init();
