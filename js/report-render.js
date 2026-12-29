// Builds a report card from the data the server sends.
// Used by the staff card page and by the parent portal.
function renderReportCard(box, d) {
  box.textContent = "";
  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined && text !== null) e.textContent = String(text);
    return e;
  };
  const table = (head, rows, nums) => {
    const wrap = el("div", "table-wrap");
    const t = el("table");
    const isNum = (i) => nums && nums.indexOf(i) !== -1;
    if (head) {
      const tr = el("tr");
      head.forEach((h, i) => tr.appendChild(el("th", isNum(i) ? "num" : "", h)));
      const th = el("thead");
      th.appendChild(tr);
      t.appendChild(th);
    }
    const tb = el("tbody");
    rows.forEach((r) => {
      const tr = el("tr");
      r.forEach((v, i) => tr.appendChild(el("td", "wrap" + (isNum(i) ? " num" : ""), v)));
      tb.appendChild(tr);
    });
    t.appendChild(tb);
    wrap.appendChild(t);
    return wrap;
  };

    box.appendChild(el("h2", "", d.school || SCHOOL_NAME));
  if (d.contact) box.appendChild(el("p", "muted", d.contact));
  box.appendChild(el("p", "muted", "Learner Progress Report · " + d.term.name + (d.level_label ? " · " + d.level_label : "")));

  box.appendChild(table(null, [
    ["Learner", d.student.full_name],
    ["Admission no.", d.student.admission_no],
    ["Class", d.class_name || "–"],
    ["Class teacher", d.class_teacher || "–"],
    ["Term", d.term.name + " (" + d.term.start + " to " + d.term.end + ")"]
  ]));

  const a = d.attendance;
  box.appendChild(el("p", "", a.days
    ? "Attendance: " + a.percent + "% (" + a.present + " present, " + a.late + " late, " + a.absent + " absent, out of " + a.days + " school days)."
    : "Attendance: no register has been recorded for this term."));

  if (!d.level) {
    box.appendChild(el("p", "msg error", "This class's grade has no CBC level yet. Set it under Report card setup."));
    return;
  }

  box.appendChild(el("h3", "", "Learning areas"));
  if (!d.areas.length) {
    box.appendChild(el("p", "muted", "No marks have been entered yet."));
  } else if (d.scale === "points") {
    box.appendChild(table(
      ["Learning area", "Score %", "Level", "Points", "Comment"],
      d.areas.map((r) => [r.area, r.score === null ? "–" : r.score, r.level || "–", r.points || "–", r.comment]),
      [1, 3]
    ));
    if (d.summary) {
      box.appendChild(el("p", "rc-total",
        "Total points: " + d.summary.total + " out of " + d.summary.possible +
        " · Mean points: " + d.summary.mean + " · Overall level: " + d.summary.level));
    }
  } else {
    box.appendChild(table(
      ["Learning area", "Level", "Comment"],
      d.areas.map((r) => [r.area, r.level || "–", r.comment])
    ));
  }

  const rated = (list) => list.filter((x) => x.level);
  const comp = rated(d.competencies);
  const vals = rated(d.values);
  if (comp.length) {
    box.appendChild(el("h3", "", "Core competencies"));
    box.appendChild(table(["Competency", "Level"], comp.map((x) => [x.item, x.level])));
  }
  if (vals.length) {
    box.appendChild(el("h3", "", "Values"));
    box.appendChild(table(["Value", "Level"], vals.map((x) => [x.item, x.level])));
  }

  box.appendChild(el("h3", "", "Remarks"));
  box.appendChild(table(null, [
    ["Class teacher", d.teacher_remarks || "–"],
    ["Head teacher", d.head_remarks || "–"]
  ]));
  if (d.next_term_opens) box.appendChild(el("p", "", "Next term opens on " + d.next_term_opens + "."));

  box.appendChild(el("p", "muted", d.scale === "points"
    ? "Key: EE1 (8 points, 90–100%), EE2 (7, 75–89%), ME1 (6, 58–74%), ME2 (5, 41–57%), AE1 (4, 31–40%), AE2 (3, 21–30%), BE1 (2, 11–20%), BE2 (1, 1–10%). EE is Exceeding, ME Meeting, AE Approaching and BE Below Expectations."
    : "Key: EE is Exceeding Expectations, ME is Meeting Expectations, AE is Approaching Expectations and BE is Below Expectations."));
  box.appendChild(el("p", "", "Class teacher signature: ______________    Parent signature: ______________"));
}
