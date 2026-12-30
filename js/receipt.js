const $ = (id) => document.getElementById(id);
const KSH = (n) => "KSh " + Number(n || 0).toLocaleString("en-KE");
const params = new URLSearchParams(location.search);
const asParent = params.get("as") === "parent";
const pid = parseInt(params.get("p"), 10);
const sid = parseInt(params.get("s"), 10);
let receiptNo = "receipt";

if (!Number.isInteger(pid) || (asParent && !Number.isInteger(sid))) {
  location.replace(asParent ? "portal.html" : "fees.html");
}
if (asParent) requireParent(); else requireLogin();

// Staff and parents use different sign-ins and different routes
const base = asParent
  ? "/api/parent/children/" + sid + "/payments/" + pid + "/receipt"
  : "/api/admin/fees/payments/" + pid + "/receipt";
const fetcher = asParent ? parentFetch : apiFetch;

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

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined && text !== null) e.textContent = String(text);
  return e;
}

function render(d) {
  receiptNo = d.receipt;
  document.title = "Receipt " + d.receipt;
  const box = $("receipt");
  box.textContent = "";
  box.appendChild(el("h2", "", d.school));
  if (d.contact) box.appendChild(el("p", "muted", d.contact));
  box.appendChild(el("h3", "", "Official receipt"));
  if (d.voided) box.appendChild(el("p", "msg error", "VOIDED. " + d.void_reason));

  const rows = [
    ["Receipt no.", d.receipt],
    ["Date paid", d.paid_on],
    ["Received from", d.paid_by || "–"],
    ["Student", d.student + " (" + d.admission_no + ")"],
    ["Class", d.class_name || "–"],
    ["Term", d.term],
    ["Paid for", d.category],
    ["Amount paid", KSH(d.amount)],
    ["Amount in words", d.words],
    ["Method", d.method || "–"],
    ["Reference", d.reference || "–"]
  ];
  if (!d.voided) {
    rows.push(["Balance on this fee", KSH(d.fee_balance)]);
    rows.push(["Total outstanding", KSH(d.total_due)]);
  }
  const wrap = el("div", "table-wrap");
  const table = el("table");
  const tb = el("tbody");
  rows.forEach(([k, v]) => {
    const tr = el("tr");
    tr.appendChild(el("th", "", k));
    tr.appendChild(el("td", "wrap", v));
    tb.appendChild(tr);
  });
  table.appendChild(tb);
  wrap.appendChild(table);
  box.appendChild(wrap);
  box.appendChild(el("p", "", "Signed for the school: ______________________"));
  box.appendChild(el("p", "muted", "Thank you. Issued on " + d.issued_on + "."));
}

async function load() {
  try {
    const r = await fetcher(base);
    if (!r.ok) { show(await errorText(r, "Could not load the receipt."), true); return; }
    render(await r.json());
  } catch (e) { fail(e); }
}

$("back").addEventListener("click", (e) => { e.preventDefault(); history.back(); });
$("printBtn").addEventListener("click", () => window.print());

$("pdfBtn").addEventListener("click", async () => {
  $("pdfBtn").disabled = true;
  try {
    const r = await fetcher(base + ".pdf");
    if (!r.ok) { show(await errorText(r, "Could not create the PDF. Use Print, then choose Save as PDF."), true); return; }
    const url = URL.createObjectURL(await r.blob());
    const a = document.createElement("a");
    a.href = url;
    a.download = receiptNo + ".pdf";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (e) { fail(e); }
  finally { $("pdfBtn").disabled = false; }
});

load();
