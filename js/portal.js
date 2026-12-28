requireParent();

const $ = (id) => document.getElementById(id);
const TABS = ["overview", "homework", "attendance", "fees", "reports", "news"];
let news = [];

function problem(text) {
  const m = $("msg");
  m.textContent = text || "";
  m.hidden = !text;
}

function make(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined && text !== null) e.textContent = String(text);
  return e;
}

function cell(v, cls) { return make("td", cls, v); }

function emptyRow(tbody, cols, text) {
  const tr = make("tr");
  const td = make("td", "empty", text);
  td.colSpan = cols;
  tr.appendChild(td);
  tbody.appendChild(tr);
}

function pct(v) { return v === null || v === undefined ? "–" : v + "%"; }

function todayStr() {
  const d = new Date();
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}

function stat(big, label) {
  const d = make("div", "stat");
  d.append(make("b", "", big), make("span", "", label));
  return d;
}

function phoneLink(phone) {
  const a = make("a", "", phone);
  a.href = "tel:" + String(phone).replace(/[^0-9+]/g, "");
  return a;
}

function newsCard(n) {
  const a = make("article", "card");
  a.append(make("small", "", (n.created_at || "").slice(0, 10)),
           make("h3", "", n.title), make("p", "", n.body || ""));
  return a;
}

async function getJson(path) {
  const r = await parentFetch(path);
  if (!r.ok) {
    let m = "Could not load this. Try again shortly.";
    try { m = (await r.json()).error || m; } catch (e) {}
    throw new Error(m);
  }
  return r.json();
}

function showTab(name) {
  TABS.forEach((t) => { $("tab-" + t).hidden = t !== name; });
  document.querySelectorAll("#tabs a").forEach((a) =>
    a.classList.toggle("active", a.dataset.tab === name));
}

// ----- overview -----
function renderOverview(profile, hw, att) {
  const stats = $("stats");
  stats.textContent = "";
  stats.append(
    stat(att ? pct(att.percent) : "–", "Attendance this term"),
    stat(pct(hw.percent), "Homework done"),
    stat(profile.class ? profile.class.name : "Not assigned", "Class")
  );

  const box = $("ovClass");
  box.textContent = "";
  const teacher = make("article", "card");
  teacher.append(make("h3", "", "Class teacher"));
  if (profile.class_teacher) {
    teacher.append(make("p", "", profile.class_teacher.name));
    const p = make("p");
    if (profile.class_teacher.phone) p.appendChild(phoneLink(profile.class_teacher.phone));
    else p.textContent = "No phone number on file.";
    teacher.appendChild(p);
  } else {
    teacher.append(make("p", "", "No class teacher assigned yet."));
  }
  box.appendChild(teacher);
  if (profile.class) {
    const info = make("article", "card");
    info.append(make("h3", "", profile.class.name));
    const lines = [
      profile.class.grade ? "Grade: " + profile.class.grade : "",
      profile.class.room ? "Room: " + profile.class.room : "",
      profile.class.schedule ? "When: " + profile.class.schedule : ""
    ].filter(Boolean).join("\n");
    info.append(make("p", "", lines || "No more details yet."));
    box.appendChild(info);
  }

  const ul = $("ovTeachers");
  ul.textContent = "";
  if (!profile.teachers.length) ul.appendChild(make("li", "", "No subject teachers listed yet."));
  profile.teachers.forEach((t) => {
    const li = make("li");
    li.append(make("b", "", t.name), make("span", "", t.subjects.join(", ")));
    ul.appendChild(li);
  });

  const due = $("ovDue");
  due.textContent = "";
  const soon = hw.homework
    .filter((h) => !h.done && h.due_on >= todayStr())
    .sort((a, b) => (a.due_on < b.due_on ? -1 : 1))
    .slice(0, 5);
  if (!soon.length) due.appendChild(make("p", "muted", "Nothing due. All caught up."));
  soon.forEach((h) => {
    const c = make("article", "card");
    const book = [h.textbook, h.pages ? "p. " + h.pages : ""].filter(Boolean).join(", ");
    c.append(make("small", "", "Due " + h.due_on), make("h3", "", h.subject),
             make("p", "", [book, h.task].filter(Boolean).join("\n")));
    due.appendChild(c);
  });

  const nb = $("ovNews");
  nb.textContent = "";
  if (!news.length) nb.appendChild(make("p", "muted", "No news yet."));
  news.slice(0, 3).forEach((n) => nb.appendChild(newsCard(n)));
}

// ----- homework -----
function renderHomework(hw) {
  $("hwSummary").textContent = hw.total
    ? hw.done + " of " + hw.total + " done (" + hw.percent + "%)"
    : "No homework has been set yet.";
  const tbody = $("hwBody");
  tbody.textContent = "";
  if (!hw.homework.length) { emptyRow(tbody, 5, "No homework yet."); return; }
  hw.homework.forEach((h) => {
    const tr = make("tr");
    tr.appendChild(cell(h.due_on));
    tr.appendChild(cell(h.subject, "wrap"));
    const book = [h.textbook, h.pages ? "p. " + h.pages : ""].filter(Boolean).join(", ");
    tr.appendChild(cell(book || "–", "wrap"));
    tr.appendChild(cell(h.task || "–", "wrap"));
    tr.appendChild(cell(h.done ? "Done" : "Not done", "pct" + (h.done ? "" : " low")));
    tbody.appendChild(tr);
  });
}

// ----- attendance -----
function renderAttendance(att) {
  const s = $("attStats");
  s.textContent = "";
  const tbody = $("absBody");
  tbody.textContent = "";
  if (!att) {
    $("attNote").textContent = "No term has been set up yet.";
    emptyRow(tbody, 3, "Nothing to show yet.");
    return;
  }
  s.append(
    stat(pct(att.percent), "Attendance"),
    stat(att.present, "Present"),
    stat(att.late, "Late"),
    stat(att.absent, "Absent"),
    stat(att.excused, "Absent with permission")
  );
  $("attNote").textContent = att.days
    ? att.term.name + ": " + att.days + " school day(s) recorded, from " + att.term.start + " to " + att.term.end + ". Attendance counts present and late days."
    : "No attendance has been recorded for " + att.term.name + " yet.";
  if (!att.absences.length) { emptyRow(tbody, 3, "No absences in this term."); return; }
  att.absences.forEach((a) => {
    const tr = make("tr");
    tr.appendChild(cell(a.day));
    tr.appendChild(cell(a.excused ? "Granted" : "Not granted"));
    tr.appendChild(cell(a.reason || "No reason given", "wrap"));
    tbody.appendChild(tr);
  });
}

// ----- load -----
async function loadChild() {
  problem("");
  const sid = $("child").value;
  if (!sid) return;
  try {
    const termId = $("term").value;
    const [profile, hw, att] = await Promise.all([
      getJson("/api/parent/children/" + sid + "/profile"),
      getJson("/api/parent/children/" + sid + "/homework"),
      termId ? getJson("/api/parent/children/" + sid + "/attendance?term=" + encodeURIComponent(termId)) : Promise.resolve(null)
    ]);
    renderOverview(profile, hw, att);
    renderHomework(hw);
    renderAttendance(att);
        if (typeof renderFees === "function") renderFees(sid);
            if (typeof renderReports === "function") renderReports(sid);
  } catch (e) {
    if (e.message !== "Session expired") problem(e.message);
  }
}

async function init() {
  try {
    const d = await getJson("/api/parent/children");
    $("hello").textContent = d.name ? "Signed in as " + d.name : "";
    const sel = $("child");
    const keep = sel.value;
    sel.textContent = "";
    d.children.forEach((c) => {
      const o = make("option", "", c.full_name + (c.class_name ? " · " + c.class_name : ""));
      o.value = c.id;
      sel.appendChild(o);
    });
    if (keep) sel.value = keep;
    if (!d.children.length) {
      problem("No children are linked to your account yet. Use Add another child below.");
      return;
    }

    const t = await getJson("/api/parent/terms");
    const ts = $("term");
    ts.textContent = "";
    t.terms.forEach((x) => {
      const o = make("option", "", x.name + " (" + x.start_date + " to " + x.end_date + ")");
      o.value = x.id;
      ts.appendChild(o);
    });
    if (t.current) ts.value = t.current;

    const nr = await fetch(API_URL + "/api/news?limit=20").catch(() => null);
    news = nr && nr.ok ? await nr.json() : [];
    const nl = $("newsList");
    nl.textContent = "";
    if (!news.length) nl.appendChild(make("p", "muted", "No news yet."));
    news.forEach((n) => nl.appendChild(newsCard(n)));

    await loadChild();
  } catch (e) {
    if (e.message !== "Session expired") problem(e.message);
  }
}

document.querySelectorAll("#tabs a").forEach((a) => {
  a.addEventListener("click", (e) => { e.preventDefault(); showTab(a.dataset.tab); });
});
$("child").addEventListener("change", loadChild);
$("term").addEventListener("change", loadChild);

$("linkForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const note = $("linkNote");
  note.textContent = "";
  const code = $("linkCode").value.trim();
  if (!code) { note.textContent = "Enter the registration code."; return; }
  try {
    const r = await parentFetch("/api/parent/link", { method: "POST", body: JSON.stringify({ code }) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) { note.textContent = d.error || "Could not add the child."; return; }
    $("linkForm").reset();
    note.textContent = "Child added.";
    init();
  } catch (e2) {
    if (e2.message !== "Session expired") note.textContent = "Can't reach the server. Try again shortly.";
  }
});

init();
