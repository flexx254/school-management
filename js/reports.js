requireLogin();

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);

function myRole() {
  try {
    let p = schoolToken().split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    p += "=".repeat((4 - (p.length % 4)) % 4);
    return JSON.parse(atob(p)).role || "";
  } catch (e) { return ""; }
}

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

function opt(v, t) {
  const o = document.createElement("option");
  o.value = v;
  o.textContent = t;
  return o;
}

function cell(v) {
  const td = document.createElement("td");
  td.textContent = String(v);
  return td;
}

async function init() {
  try {
    const teacher = myRole() === "teacher";
    const [t, c] = await Promise.all([
      apiFetch("/api/admin/terms"),
      apiFetch(teacher ? "/api/me/classes" : "/api/admin/classes")
    ]);
    if (!t.ok) { show(await errorText(t, "Could not load terms."), true); return; }
    if (!c.ok) { show(await errorText(c, "Could not load classes."), true); return; }
    const terms = await t.json();
    const cd = await c.json();
    const classes = teacher ? cd.classes : cd;
    if (!terms.length) { show("Add a term first (Manage → Terms).", true); return; }
    if (!classes.length) { show("There are no classes to show.", true); return; }
    const today = new Date().toISOString().slice(0, 10);
    terms.forEach((x) => $("term").appendChild(opt(x.id, x.name)));
    const cur = terms.find((x) => x.start_date <= today && today <= x.end_date);
    $("term").value = (cur || terms[0]).id;
    classes.forEach((x) => $("cls").appendChild(opt(x.id, x.name)));
    const want = params.get("c");
    if (want && classes.some((x) => String(x.id) === want)) $("cls").value = want;
    load();
  } catch (e) { fail(e); }
}

async function load() {
  const term = $("term").value;
  const cls = $("cls").value;
  if (!term || !cls) return;
  try {
    const r = await apiFetch("/api/admin/reports/class/" + cls + "/overview?term=" + encodeURIComponent(term));
    if (!r.ok) { show(await errorText(r, "Could not load the class."), true); return; }
    const d = await r.json();
    $("msg").hidden = true;
    $("info").textContent = d.level
      ? d.level_label + ". " + (d.scale === "points" ? "Scores with eight sub-levels (EE1 to BE2)." : "Four performance levels (EE, ME, AE, BE).")
      : "This class's grade has no CBC level yet. An admin must set it under Report card setup.";
    const area = $("area");
    area.textContent = "";
    d.areas.forEach((a) => area.appendChild(opt(a.id, a.name)));
    $("marksBtn").disabled = !d.areas.length;
    $("pubBar").hidden = !d.can_publish;
    const tbody = $("tbody");
    tbody.textContent = "";
    if (!d.students.length) {
      const tr = document.createElement("tr");
      const td = document.createElement("td");
      td.colSpan = 4;
      td.className = "empty";
      td.textContent = "No students in this class.";
      tr.appendChild(td);
      tbody.appendChild(tr);
    }
    d.students.forEach((s) => {
      const tr = document.createElement("tr");
      tr.append(
        cell(s.full_name + " (" + s.admission_no + ")"),
        cell(s.marks + " of " + d.total_areas),
        cell(s.published ? "Published" : "Draft")
      );
      const act = document.createElement("td");
      act.className = "row-actions";
      const a = document.createElement("a");
      a.href = "report-card.html?s=" + s.id + "&t=" + encodeURIComponent(term);
      a.className = "btn btn-outline btn-small";
      a.textContent = "Report card";
      act.appendChild(a);
      tr.appendChild(act);
      tbody.appendChild(tr);
    });
  } catch (e) { fail(e); }
}

async function publish(flag) {
  const word = flag ? "Publish every report card in this class to parents?" : "Hide every report card in this class from parents?";
  if (!confirm(word)) return;
  try {
    const r = await apiFetch("/api/admin/reports/class/" + $("cls").value + "/publish", {
      method: "POST", body: JSON.stringify({ term_id: $("term").value, publish: flag })
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) { show(d.error || "Could not change that.", true); return; }
    show(flag ? "Published for " + d.students + " student(s)." : "Hidden from parents.", false);
    load();
  } catch (e) { fail(e); }
}

$("term").addEventListener("change", load);
$("cls").addEventListener("change", load);
$("marksBtn").addEventListener("click", () => {
  location.href = "report-marks.html?c=" + $("cls").value + "&t=" + encodeURIComponent($("term").value) + "&a=" + $("area").value;
});
$("pubBtn").addEventListener("click", () => publish(true));
$("unpubBtn").addEventListener("click", () => publish(false));
init();
