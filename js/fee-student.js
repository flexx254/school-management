requireLogin();

const $ = (id) => document.getElementById(id);
const KSH = (n) => "KSh " + Number(n || 0).toLocaleString("en-KE");
const params = new URLSearchParams(location.search);
const sid = parseInt(params.get("s"), 10);
let termId = parseInt(params.get("t"), 10);
let payItem = null;
let contacts = [];
if (!Number.isInteger(sid)) location.replace("fees.html");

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

function cell(v, cls) {
  const td = document.createElement("td");
  td.textContent = String(v);
  if (cls) td.className = cls;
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

function stat(big, label, cls) {
  const d = document.createElement("div");
  d.className = "stat";
  const b = document.createElement("b");
  b.textContent = big;
  if (cls) b.className = cls;
  const s = document.createElement("span");
  s.textContent = label;
  d.append(b, s);
  return d;
}

function opt(value, text) {
  const o = document.createElement("option");
  o.value = value;
  o.textContent = text;
  return o;
}

function todayStr() {
  const d = new Date();
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}

async function loadTerms() {
  const r = await apiFetch("/api/admin/terms");
  if (!r.ok) { show(await errorText(r, "Could not load terms."), true); return false; }
  const terms = await r.json();
  if (!terms.length) { show("Add a term first (Manage → Terms).", true); return false; }
  const sel = $("term");
  sel.textContent = "";
  terms.forEach((t) => sel.appendChild(opt(t.id, t.name)));
  const today = todayStr();
  const cur = terms.find((t) => t.start_date <= today && today <= t.end_date);
  if (!Number.isInteger(termId) || !terms.some((t) => t.id === termId)) termId = (cur || terms[0]).id;
  sel.value = termId;
  return true;
}

async function loadOptions() {
  const sel = $("feeSel");
  sel.textContent = "";
  try {
    const r = await apiFetch("/api/admin/fees/students/" + sid + "/options?term=" + encodeURIComponent(termId));
    if (!r.ok) { show(await errorText(r, "Could not load the available fees."), true); return; }
    const list = await r.json();
    list.forEach((e) => sel.appendChild(opt(e.id,
      e.category + " · " + KSH(e.amount) + (e.kind === "optional" ? " · optional" : ""))));
    $("addBtn").disabled = !list.length;
    $("optNote").textContent = list.length ? "" :
      "Nothing more to add. Every fee in this term's structure for this student's grade is already on the statement, or the structure is empty (Fees → Fee structure).";
  } catch (e) { fail(e); }
}

async function load() {
  try {
    const r = await apiFetch("/api/admin/fees/students/" + sid + "?term=" + encodeURIComponent(termId));
    if (!r.ok) { show(await errorText(r, "Could not load the statement."), true); return; }
    const d = await r.json();
    contacts = d.contacts || [];
    $("title").textContent = d.student.full_name + " (" + d.student.admission_no + ")" +
      (d.student.class_name ? " · " + d.student.class_name : "") + (d.student.left ? " · left school" : "");

    const stats = $("stats");
    stats.textContent = "";
    stats.append(
      stat(KSH(d.total), "Charged"),
      stat(KSH(d.paid), "Paid"),
      stat(KSH(d.balance), "Balance this term"),
      stat(KSH(d.previous_balance), "Arrears from earlier terms"),
      stat(KSH(d.due), "Total due", d.due > 0 ? "due" : "")
    );

    const items = $("items");
    items.textContent = "";
    if (!d.items.length) emptyRow(items, 5, "No fees charged this term.");
    d.items.forEach((i) => {
      const tr = document.createElement("tr");
      tr.appendChild(cell(i.category, "wrap"));
      tr.appendChild(cell(KSH(i.amount), "num"));
      tr.appendChild(cell(KSH(i.paid), "num"));
      tr.appendChild(cell(KSH(i.balance), "num" + (i.balance > 0 ? " due" : "")));
      const act = document.createElement("td");
      act.className = "row-actions";
      if (i.balance > 0) act.append(button("Record payment", "btn-yellow", () => openPay(i)), " ");
      act.append(button("Edit amount", "btn-outline", () => editAmount(i)));
      if (i.paid === 0) act.append(" ", button("Remove", "btn-danger", () => removeItem(i)));
      tr.appendChild(act);
      items.appendChild(tr);
    });

    const pays = $("pays");
    pays.textContent = "";
    if (!d.payments.length) emptyRow(pays, 7, "No payments recorded this term.");
    d.payments.forEach((p) => {
      const tr = document.createElement("tr");
      const rc = document.createElement("td");
      const ra = document.createElement("a");
      ra.href = "receipt.html?p=" + p.id;
      ra.className = "receipt-link";
      ra.title = "Open receipt";
      ra.textContent = p.receipt;
      rc.appendChild(ra);
      tr.appendChild(rc);
      tr.appendChild(cell(p.paid_on));
      tr.appendChild(cell(p.category, "wrap"));
      tr.appendChild(cell(p.method || "–"));
      tr.appendChild(cell(p.reference || "–", "wrap"));
      tr.appendChild(cell(KSH(p.amount), "num"));
      const act = document.createElement("td");
      act.className = "row-actions";
      if (p.voided) act.textContent = "Voided: " + p.void_reason;
      else act.appendChild(button("Void", "btn-danger", () => voidPayment(p)));
      tr.appendChild(act);
      pays.appendChild(tr);
    });
    loadOptions();
  } catch (e) { fail(e); }
}

function fillPayBy() {
  const sel = $("payBy");
  sel.textContent = "";
  contacts.forEach((c) => sel.appendChild(opt(c.label, c.label)));
  sel.appendChild(opt("__other", "Someone else…"));
  $("payOther").value = "";
  $("payOtherWrap").hidden = sel.value !== "__other";
}

function openPay(item) {
  payItem = item;
  $("payTitle").textContent = "Record a payment for " + item.category + " (balance " + KSH(item.balance) + ")";
  $("payAmount").value = item.balance;
  $("payDate").value = todayStr();
  $("payRef").value = "";
  fillPayBy();
  $("paySection").hidden = false;
  $("payAmount").focus();
  $("paySection").scrollIntoView();
}

async function editAmount(item) {
  const v = prompt("New amount for " + item.category + " (KSh)", item.amount);
  if (v === null) return;
  try {
    const r = await apiFetch("/api/admin/fees/items/" + item.id, { method: "PUT", body: JSON.stringify({ amount: v }) });
    if (!r.ok) { show(await errorText(r, "Could not change the amount."), true); return; }
    show("Amount changed.", false);
    load();
  } catch (e) { fail(e); }
}

async function removeItem(item) {
  if (!confirm("Remove " + item.category + " from this student's fees?")) return;
  try {
    const r = await apiFetch("/api/admin/fees/items/" + item.id, { method: "DELETE" });
    if (!r.ok) { show(await errorText(r, "Could not remove the fee."), true); return; }
    show("Fee removed.", false);
    load();
  } catch (e) { fail(e); }
}

async function voidPayment(p) {
  const reason = prompt("Why is receipt " + p.receipt + " being voided? (required)");
  if (reason === null) return;
  try {
    const r = await apiFetch("/api/admin/fees/payments/" + p.id + "/void", { method: "POST", body: JSON.stringify({ reason: reason.trim() }) });
    if (!r.ok) { show(await errorText(r, "Could not void the payment."), true); return; }
    show("Payment voided.", false);
    load();
  } catch (e) { fail(e); }
}

$("payBy").addEventListener("change", () => { $("payOtherWrap").hidden = $("payBy").value !== "__other"; });

$("payForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!payItem) return;
  const amount = $("payAmount").value.trim().replace(/,/g, "");
  if (!/^[0-9]+$/.test(amount) || Number(amount) < 1) { show("Enter a whole amount in shillings.", true); return; }
  let paidBy = $("payBy").value;
  if (paidBy === "__other") {
    paidBy = $("payOther").value.trim();
    if (!paidBy) { show("Enter the name of the person paying.", true); return; }
  }
  $("payBtn").disabled = true;
  try {
    const r = await apiFetch("/api/admin/fees/items/" + payItem.id + "/payments", {
      method: "POST",
      body: JSON.stringify({ amount, paid_on: $("payDate").value, method: $("payMethod").value, reference: $("payRef").value.trim(), paid_by: paidBy })
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) { show(d.error || "Could not save the payment.", true); return; }
    $("paySection").hidden = true;
    payItem = null;
    if (confirm("Payment recorded. Receipt " + d.receipt + ". Open the receipt to print or download it?")) {
      location.href = "receipt.html?p=" + d.id;
      return;
    }
    show("Payment recorded. Receipt " + d.receipt + ".", false);
    load();
  } catch (e2) { fail(e2); }
  finally { $("payBtn").disabled = false; }
});

$("payCancel").addEventListener("click", () => { $("paySection").hidden = true; payItem = null; });

$("addForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const structureId = $("feeSel").value;
  if (!structureId) { show("Choose a fee.", true); return; }
  $("addBtn").disabled = true;
  try {
    const r = await apiFetch("/api/admin/fees/students/" + sid + "/items", {
      method: "POST", body: JSON.stringify({ term_id: termId, structure_id: structureId })
    });
    if (!r.ok) { show(await errorText(r, "Could not add the fee."), true); return; }
    show("Fee added.", false);
    load();
  } catch (e2) { fail(e2); }
  finally { $("addBtn").disabled = false; }
});

$("term").addEventListener("change", () => {
  termId = parseInt($("term").value, 10);
  $("paySection").hidden = true;
  load();
});

(async function () {
  try {
    if (await loadTerms()) load();
  } catch (e) { fail(e); }
})();
