requireLogin();

const $ = (id) => document.getElementById(id);

function myRole() {
  try {
    let p = schoolToken().split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    p += "=".repeat((4 - (p.length % 4)) % 4);
    return JSON.parse(atob(p)).role || "";
  } catch (e) { return ""; }
}
if (myRole() !== "admin") {
  $("main").textContent = "This page is for admins.";
  throw new Error("Not an admin");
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

function guess(name) {
  const n = String(name).toLowerCase();
  if (/^(pp|pre)/.test(n)) return "pre_primary";
  const m = n.match(/(\d+)/);
  if (!m) return "";
  const g = parseInt(m[1], 10);
  if (g >= 1 && g <= 3) return "lower_primary";
  if (g >= 4 && g <= 6) return "upper_primary";
  if (g >= 7 && g <= 9) return "junior";
  return "";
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
    const r = await apiFetch("/api/admin/cbc/setup");
    if (!r.ok) { show(await errorText(r, "Could not load the setup."), true); return; }
    const d = await r.json();

    const gb = $("gradeBody");
    gb.textContent = "";
    if (!d.grades.length) {
      const tr = document.createElement("tr");
      const td = document.createElement("td");
      td.colSpan = 3;
      td.className = "empty";
      td.textContent = "Add grades first (Manage → Grades).";
      tr.appendChild(td);
      gb.appendChild(tr);
    }
    d.grades.forEach((g) => {
      const tr = document.createElement("tr");
      const name = document.createElement("td");
      name.textContent = g.name;
      const sel = document.createElement("select");
      sel.className = "search";
      sel.setAttribute("aria-label", "CBC level for " + g.name);
      const blank = document.createElement("option");
      blank.value = "";
      blank.textContent = "Not set";
      sel.appendChild(blank);
      d.levels.forEach((l) => {
        const o = document.createElement("option");
        o.value = l.code;
        o.textContent = l.label;
        sel.appendChild(o);
      });
      const suggested = !g.cbc_level && guess(g.name);
      sel.value = g.cbc_level || suggested || "";
      const c1 = document.createElement("td");
      c1.appendChild(sel);
      if (suggested) {
        const s = document.createElement("small");
        s.className = "muted";
        s.textContent = "Suggested from the name";
        c1.appendChild(s);
      }
      const c2 = document.createElement("td");
      c2.className = "row-actions";
      c2.appendChild(button("Save", "btn-yellow", () => saveGrade(g, sel.value)));
      tr.append(name, c1, c2);
      gb.appendChild(tr);
    });

    const box = $("areas");
    box.textContent = "";
    d.levels.forEach((l) => {
      const h = document.createElement("h3");
      h.textContent = l.label;
      box.appendChild(h);
      const list = d.areas[l.code] || [];
      const tw = document.createElement("div");
      tw.className = "table-wrap";
      const t = document.createElement("table");
      const tb = document.createElement("tbody");
      if (!list.length) {
        const tr = document.createElement("tr");
        const td = document.createElement("td");
        td.className = "empty";
        td.textContent = "No learning areas yet.";
        tr.appendChild(td);
        tb.appendChild(tr);
      }
      list.forEach((a) => {
        const tr = document.createElement("tr");
        const n = document.createElement("td");
        n.className = "wrap";
        n.textContent = a.name;
        const act = document.createElement("td");
        act.className = "row-actions";
        act.appendChild(button("Remove", "btn-danger", () => removeArea(a)));
        tr.append(n, act);
        tb.appendChild(tr);
      });
      t.appendChild(tb);
      tw.appendChild(t);
      box.appendChild(tw);

      const form = document.createElement("form");
      form.className = "toolbar";
      const input = document.createElement("input");
      input.className = "search";
      input.maxLength = 80;
      input.placeholder = "Add a learning area";
      input.setAttribute("aria-label", "New learning area for " + l.label);
      const add = document.createElement("button");
      add.type = "submit";
      add.className = "btn btn-outline btn-small";
      add.textContent = "Add";
      form.append(input, add);
      form.addEventListener("submit", (e) => { e.preventDefault(); addArea(l.code, input); });
      box.appendChild(form);
    });
  } catch (e) { fail(e); }
}

async function saveGrade(g, level) {
  try {
    const r = await apiFetch("/api/admin/cbc/grades/" + g.id, { method: "PUT", body: JSON.stringify({ cbc_level: level }) });
    if (!r.ok) { show(await errorText(r, "Could not save."), true); return; }
    show("Saved " + g.name + ".", false);
  } catch (e) { fail(e); }
}

async function addArea(level, input) {
  const name = input.value.trim();
  if (!name) { show("Enter a learning area name.", true); return; }
  try {
    const r = await apiFetch("/api/admin/cbc/areas", { method: "POST", body: JSON.stringify({ level, name }) });
    if (!r.ok) { show(await errorText(r, "Could not add it."), true); return; }
    show("Added.", false);
    load();
  } catch (e) { fail(e); }
}

async function removeArea(a) {
  if (!confirm("Remove " + a.name + "? Marks already entered for it are deleted too.")) return;
  try {
    const r = await apiFetch("/api/admin/cbc/areas/" + a.id, { method: "DELETE" });
    if (!r.ok) { show(await errorText(r, "Could not remove it."), true); return; }
    show("Removed.", false);
    load();
  } catch (e) { fail(e); }
}

load();
