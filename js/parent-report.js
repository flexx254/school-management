const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const sid = parseInt(params.get("s"), 10);
const tid = parseInt(params.get("t"), 10);
if (!Number.isInteger(sid) || !Number.isInteger(tid)) location.replace("portal.html");
requireParent();

const base = "/api/parent/children/" + sid + "/reports/" + tid;
let fileName = "report-card";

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

async function load() {
  try {
    const r = await parentFetch(base);
    if (!r.ok) { show(await errorText(r, "Could not load the report card."), true); return; }
    const d = await r.json();
    renderReportCard($("card"), d);
    fileName = "report-card-" + d.student.admission_no;
    document.title = d.student.full_name + " · Report card";
  } catch (e) { fail(e); }
}

$("back").addEventListener("click", (e) => { e.preventDefault(); location.href = "portal.html"; });
$("printBtn").addEventListener("click", () => window.print());

$("pdfBtn").addEventListener("click", async () => {
  $("pdfBtn").disabled = true;
  try {
    const r = await parentFetch(base + "/pdf");
    if (!r.ok) { show(await errorText(r, "Could not create the PDF. Use Print, then choose Save as PDF."), true); return; }
    const url = URL.createObjectURL(await r.blob());
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName + ".pdf";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (e) { fail(e); }
  finally { $("pdfBtn").disabled = false; }
});

load();
