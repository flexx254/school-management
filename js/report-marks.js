requireLogin();

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const cid = parseInt(params.get("c"), 10);
const termId = parseInt(params.get("t"), 10);
const areaId = parseInt(params.get("a"), 10);
if (!Number.isInteger(cid) || !Number.isInteger(termId) || !Number.isInteger(areaId)) location.replace("reports.html");
$("back").href = "reports.html?c=" + cid;

const POINT_LEVELS = ["EE1", "EE2", "ME1", "ME2", "AE1", "AE2", "BE1", "BE2"];
const RUBRIC = [["EE", "EE – Exceeding Expectations"], ["ME", "ME – Meeting Expectations"],
                ["AE", "AE – Approaching Expectations"], ["BE", "BE – Below Expectations"]];
let scale = "points";
let rows = [];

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

function levelFromScore(s) {
  if (s >= 90) return "EE1";
  if (s >= 75) return "EE2";
  if (s >= 58) return "ME1";
  if (s >= 41) return "ME2";
  if (s >= 31) return "AE1";
  if (s >= 21) return "AE2";
  if (s >= 11) return "BE1";
  return "BE2";
}

function levelSelect(value) {
  const sel = document.createElement("select");
  sel.className = "search";
  const blank = document.createElement("option");
  blank.value = "";
  blank.textContent = "–";
  sel.appendChild(blank);
  const opts = scale === "points" ? POINT_LEVELS.map((l) => [l, l]) : RUBRIC;
  opts.forEach(([v, t]) => {
    const o = document.createElement("option");
    o.value = v;
    o.textContent = t;
    sel.appendChild(o);
  });
  sel.value = value || "";
  return sel;
}

async function load() {
  try {
    const r = await apiFetch("/api/admin/reports/class/" + cid + "/marks?term=" + termId + "&area=" + areaId);
    if (!r.ok) { show(await errorText(r, "Could not load the class."), true); return; }
    const d = await r.json();
    scale = d.scale;
    $("title").textContent = d.area + " · " + d["class"];
    $("help").textContent = scale === "points"
      ? "Type each learner's score out of 100 and the level fills in. You can also choose a level without a score."
      : "Choose a performance level for each learner. Leave a row blank to skip it.";
    const head = document.createElement("tr");
    (scale === "points" ? ["Learner", "Score %", "Level", "Comment"] : ["Learner", "Level", "Comment"]).forEach((h) => {
      const th = document.createElement("th");
      th.textContent = h;
      head.appendChild(th);
    });
    $("thead").textContent = "";
    $("thead").appendChild(head);

    const tbody = $("tbody");
    tbody.textContent = "";
    rows = [];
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
      const name = document.createElement("td");
      name.className = "wrap";
      name.textContent = s.full_name + " (" + s.admission_no + ")" + (s.locked ? " · published" : "");
      tr.appendChild(name);

      let score = null;
      const level = levelSelect(s.level);
      if (scale === "points") {
        score = document.createElement("input");
        score.type = "number";
        score.min = 0;
        score.max = 100;
        score.className = "search";
        score.setAttribute("aria-label", "Score for " + s.full_name);
        score.value = s.score === null ? "" : s.score;
        score.addEventListener("input", () => {
          const n = parseInt(score.value, 10);
          if (score.value !== "" && n >= 0 && n <= 100) level.value = levelFromScore(n);
        });
        const c1 = document.createElement("td");
        c1.appendChild(score);
        tr.appendChild(c1);
      }
      level.setAttribute("aria-label", "Level for " + s.full_name);
      const c2 = document.createElement("td");
      c2.appendChild(level);
      tr.appendChild(c2);

      const comment = document.createElement("input");
      comment.className = "search";
      comment.maxLength = 120;
      comment.placeholder = "Comment (optional)";
      comment.setAttribute("aria-label", "Comment for " + s.full_name);
      comment.value = s.comment || "";
      const c3 = document.createElement("td");
      c3.className = "wrap";
      c3.appendChild(comment);
      tr.appendChild(c3);

      if (s.locked) [score, level, comment].forEach((x) => { if (x) x.disabled = true; });
      rows.push({ id: s.id, score, level, comment, locked: s.locked });
      tbody.appendChild(tr);
    });
  } catch (e) { fail(e); }
}

$("saveBtn").addEventListener("click", async () => {
  const payload = rows.filter((x) => !x.locked).map((x) => ({
    student_id: x.id,
    score: x.score ? x.score.value.trim() : "",
    level: x.level.value,
    comment: x.comment.value.trim()
  }));
  if (!payload.length) { show("There is nothing to save.", true); return; }
  $("saveBtn").disabled = true;
  try {
    const r = await apiFetch("/api/admin/reports/class/" + cid + "/marks", {
      method: "POST", body: JSON.stringify({ term_id: termId, area_id: areaId, rows: payload })
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) { show(d.error || "Could not save the marks.", true); return; }
    show("Saved " + d.saved + " mark(s)." + (d.cleared ? " Cleared " + d.cleared + "." : ""), false);
    load();
  } catch (e) { fail(e); }
  finally { $("saveBtn").disabled = false; }
});

load();
