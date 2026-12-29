requireLogin();

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const sid = parseInt(params.get("s"), 10);
let termId = parseInt(params.get("t"), 10);
if (!Number.isInteger(sid)) location.replace("reports.html");

function myRole() {
  try {
    let p = schoolToken().split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    p += "=".repeat((4 - (p.length % 4)) % 4);
    return JSON.parse(atob(p)).role || "";
  } catch (e) { return ""; }
}
const office = myRole() === "admin" || myRole() === "office";
$("officeFields").hidden = !office;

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

function ratingRow(box, x) {
  const label = document.createElement("label");
  label.className = "field";
  label.append(x.item);
  const sel = document.createElement("select");
  sel.dataset.item = x.item;
  [["", "–"], ["EE", "EE – Exceeding"], ["ME", "ME – Meeting"], ["AE", "AE – Approaching"], ["BE", "BE – Below"]].forEach(([v, t]) => {
    const o = document.createElement("option");
    o.value = v;
    o.textContent = t;
    sel.appendChild(o);
  });
  sel.value = x.level || "";
  label.appendChild(sel);
  box.appendChild(label);
}

async function loadTerms() {
  const r = await apiFetch("/api/admin/terms");
  if (!r.ok) { show(await errorText(r, "Could not load terms."), true); return false; }
  const terms = await r.json();
  if (!terms.length) { show("Add a term first (Manage → Terms).", true); return false; }
  const sel = $("term");
  terms.forEach((t) => {
    const o = document.createElement("option");
    o.value = t.id;
    o.textContent = t.name;
    sel.appendChild(o);
  });
  const today = new Date().toISOString().slice(0, 10);
  const cur = terms.find((t) => t.start_date <= today && today <= t.end_date);
  if (!terms.some((t) => t.id === termId)) termId = (cur || terms[0]).id;
  sel.value = termId;
  return true;
}

async function load() {
  try {
    const r = await apiFetch("/api/admin/reports/student/" + sid + "?term=" + encodeURIComponent(termId));
    if (!r.ok) { show(await errorText(r, "Could not load the report card."), true); return; }
    const d = await r.json();
    $("msg").hidden = true;
    renderReportCard($("card"), d);
    $("status").textContent = d.published ? "Published to parents." : "Draft. Parents can't see it until the office publishes it.";
    $("tRemarks").value = d.teacher_remarks;
    $("hRemarks").value = d.head_remarks;
    $("nextTerm").value = d.next_term_opens;
    $("comps").textContent = "";
    $("vals").textContent = "";
    d.competencies.forEach((x) => ratingRow($("comps"), x));
    d.values.forEach((x) => ratingRow($("vals"), x));
    document.title = d.student.full_name + " · Report card";
  } catch (e) { fail(e); }
}

$("form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const ratings = {};
  document.querySelectorAll("#comps select, #vals select").forEach((s) => { ratings[s.dataset.item] = s.value; });
  const body = { term_id: termId, teacher_remarks: $("tRemarks").value.trim(), ratings };
  if (office) {
    body.head_remarks = $("hRemarks").value.trim();
    body.next_term_opens = $("nextTerm").value;
  }
  $("saveBtn").disabled = true;
  try {
    const r = await apiFetch("/api/admin/reports/student/" + sid, { method: "PUT", body: JSON.stringify(body) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) { show(d.error || "Could not save.", true); return; }
    show("Saved.", false);
    load();
  } catch (e2) { fail(e2); }
  finally { $("saveBtn").disabled = false; }
});

$("term").addEventListener("change", () => { termId = parseInt($("term").value, 10); load(); });
$("printBtn").addEventListener("click", () => window.print());
$("pdfBtn").addEventListener("click", async () => {
  $("pdfBtn").disabled = true;
  try {
    const r = await apiFetch("/api/admin/reports/student/" + sid + "/pdf?term=" + encodeURIComponent(termId));
    if (!r.ok) { show(await errorText(r, "Could not create the PDF. Use Print, then choose Save as PDF."), true); return; }
    const url = URL.createObjectURL(await r.blob());
    const a = document.createElement("a");
    a.href = url;
    a.download = "report-card-" + sid + ".pdf";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (e) { fail(e); }
  finally { $("pdfBtn").disabled = false; }
});
(async function () {
  try { if (await loadTerms()) load(); } catch (e) { fail(e); }
})();
