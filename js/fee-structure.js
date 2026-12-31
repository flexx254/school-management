requireLogin();

const $ = (id) => document.getElementById(id);
const KSH = (n) => "KSh " + Number(n || 0).toLocaleString("en-KE");
const DEFAULT_FEES = ["Tuition", "Food", "Transport", "Swimming", "Skating", "Trip", "Uniform", "Books"];
let terms = [];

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

function button(label, cls, onClick) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "btn btn-small " + cls;
  b.textContent = label;
  b.addEventListener("click", onClick);
  return b;
}

async function load() {
  try {
    const r = await apiFetch("/api/admin/fees/structure?term=" + encodeURIComponent($("term").value));
    if (!r.ok) { show(await errorText(r, "Could not load the fee structure."), true); return; }
    const d = await r.json();
    const tbody = $("tbody");
    tbody.textContent = "";
    if (!d.items.length) {
      const tr = document.createElement("tr");
      const td = document.createElement("td");
      td.colSpan = 5;
      td.className = "empty";
      td.textContent = "No fees set up for this term yet. Add them below, or copy from another term.";
      tr.appendChild(td);
      tbody.appendChild(tr);
    }
    d.items.forEach((e) => {
      const tr = document.createElement("tr");
      tr.appendChild(cell(e.category, "wrap"));
      tr.appendChild(cell(e.grade_name));
      tr.appendChild(cell(KSH(e.amount), "num"));
      tr.appendChild(cell(e.kind === "optional" ? "Optional" : "Compulsory"));
      const act = document.createElement("td");
      act.className = "row-actions";
      const other = e.kind === "optional" ? "compulsory" : "optional";
      act.append(
        button("Edit amount", "btn-outline", () => editAmount(e)), " ",
        button("Make " + other, "btn-outline", () => update(e, e.amount, other)), " ",
        button("Remove", "btn-danger", () => remove(e))
      );
      tr.appendChild(act);
      tbody.appendChild(tr);
    });
  } catch (e) { fail(e); }
}

async function update(e, amount, kind) {
  try {
    const r = await apiFetch("/api/admin/fees/structure/" + e.id, { method: "PUT", body: JSON.stringify({ amount, kind }) });
    if (!r.ok) { show(await errorText(r, "Could not save."), true); return; }
    show("Saved.", false);
    load();
  } catch (e2) { fail(e2); }
}

function editAmount(e) {
  const v = prompt("New amount for " + e.category + " (KSh). Fees already charged do not change.", e.amount);
  if (v === null) return;
  update(e, v.trim().replace(/,/g, ""), e.kind);
}

async function remove(e) {
  if (!confirm("Remove " + e.category + " (" + e.grade_name + ") from this term's structure? Students already charged keep it.")) return;
  try {
    const r = await apiFetch("/api/admin/fees/structure/" + e.id, { method: "DELETE" });
    if (!r.ok) { show(await errorText(r, "Could not remove it."), true); return; }
    show("Removed.", false);
    load();
  } catch (e2) { fail(e2); }
}

function fillFrom() {
  const sel = $("from");
  sel.textContent = "";
  terms.filter((t) => String(t.id) !== $("term").value).forEach((t) => sel.appendChild(opt(t.id, t.name)));
  $("copyBtn").disabled = !sel.options.length;
}

async function init() {
  try {
    const [t, g] = await Promise.all([apiFetch("/api/admin/terms"), apiFetch("/api/admin/grades")]);
    if (!t.ok) { show(await errorText(t, "Could not load terms."), true); return; }
    terms = await t.json();
    if (!terms.length) { show("Add a term first (Manage → Terms).", true); return; }
    const grades = g.ok ? await g.json() : [];
    const today = new Date().toISOString().slice(0, 10);
    terms.forEach((x) => $("term").appendChild(opt(x.id, x.name)));
    const cur = terms.find((x) => x.start_date <= today && today <= x.end_date);
    $("term").value = (cur || terms[0]).id;
    $("grade").appendChild(opt("", "All grades"));
    grades.forEach((x) => $("grade").appendChild(opt(x.id, x.name)));
    const dl = $("cats");
    DEFAULT_FEES.forEach((n) => { const o = document.createElement("option"); o.value = n; dl.appendChild(o); });
    fillFrom();
    load();
  } catch (e) { fail(e); }
}

$("term").addEventListener("change", () => { fillFrom(); load(); });

$("addForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const category = $("category").value.trim();
  const amount = $("amount").value.trim().replace(/,/g, "");
  if (!category) { show("Enter a fee name.", true); return; }
  if (!/^[0-9]+$/.test(amount) || Number(amount) < 1) { show("Enter a whole amount in shillings.", true); return; }
  $("addBtn").disabled = true;
  try {
    const r = await apiFetch("/api/admin/fees/structure", {
      method: "POST",
      body: JSON.stringify({ term_id: $("term").value, category, amount, grade_id: $("grade").value, kind: $("kind").value })
    });
    if (!r.ok) { show(await errorText(r, "Could not add the fee."), true); return; }
    $("category").value = "";
    $("amount").value = "";
    show("Fee added.", false);
    load();
  } catch (e2) { fail(e2); }
  finally { $("addBtn").disabled = false; }
});

$("copyBtn").addEventListener("click", async () => {
  if (!confirm("Copy the fee structure from " + $("from").options[$("from").selectedIndex].text + " into this term?")) return;
  try {
    const r = await apiFetch("/api/admin/fees/structure/copy", {
      method: "POST", body: JSON.stringify({ from_term_id: $("from").value, to_term_id: $("term").value })
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) { show(d.error || "Could not copy.", true); return; }
    show("Copied " + d.copied + " fee(s).", false);
    load();
  } catch (e) { fail(e); }
});

init();
