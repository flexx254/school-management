requireLogin();

const $ = (id) => document.getElementById(id);
const TEMPLATE =
  "admission_no,full_name,class,father_name,father_phone,mother_name,mother_phone,guardian_name,guardian_phone,email\n" +
  "1001,Sample Student,Grade 4 East,Sample Father,0712345678,Sample Mother,0722111222,,,\n";
let checkedText = null;

function show(text, isError) {
  const m = $("msg");
  m.textContent = text;
  m.className = isError ? "msg error" : "msg";
  m.hidden = false;
}

function resetCheck() {
  checkedText = null;
  $("importBtn").disabled = true;
  $("resultSection").hidden = true;
}

function renderResult(d) {
  $("resultSection").hidden = false;
  const problems = d.errors.length + d.more_errors;
  $("summary").textContent =
    d.rows + " row(s) read. " + d.ok + " ready to import" +
    (problems ? ". " + problems + " with problems. Fix them in your file and check again." : ". No problems found.");
  const tbody = $("errBody");
  tbody.textContent = "";
  d.errors.forEach((e) => {
    const tr = document.createElement("tr");
    const a = document.createElement("td");
    a.textContent = e.row;
    const b = document.createElement("td");
    b.className = "wrap";
    b.textContent = e.message;
    tr.append(a, b);
    tbody.appendChild(tr);
  });
  if (d.more_errors) {
    const tr = document.createElement("tr");
    const td = document.createElement("td");
    td.colSpan = 2;
    td.className = "empty";
    td.textContent = "…and " + d.more_errors + " more problems.";
    tr.appendChild(td);
    tbody.appendChild(tr);
  }
  $("errWrap").hidden = !problems;
}

async function run(commit) {
  const text = $("text").value;
  if (!text.trim()) { show("Add a file or paste your list first.", true); return; }
  $("msg").hidden = true;
  $("checkBtn").disabled = true;
  $("importBtn").disabled = true;
  try {
    const r = await apiFetch("/api/admin/students/import", {
      method: "POST", body: JSON.stringify({ csv: text, commit })
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) { show(d.error || "Could not process the list.", true); return; }
    if (commit) {
      show("Imported " + d.imported + " student(s).", false);
      $("text").value = "";
      $("file").value = "";
      resetCheck();
      return;
    }
    renderResult(d);
    if (!d.errors.length && !d.more_errors && d.ok > 0) {
      checkedText = text;
      $("importBtn").disabled = false;
    }
  } catch (e) {
    if (e.message !== "Session expired") show("Can't reach the server. Try again shortly.", true);
  } finally {
    $("checkBtn").disabled = false;
    if (checkedText === null) $("importBtn").disabled = true;
  }
}

$("tplBtn").addEventListener("click", () => {
  const url = URL.createObjectURL(new Blob([TEMPLATE], { type: "text/csv" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = "students-template.csv";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
});

$("file").addEventListener("change", async (e) => {
  const f = e.target.files[0];
  if (!f) return;
  if (f.size > 300000) { show("That file is too big. Import up to 500 students at a time.", true); return; }
  $("text").value = await f.text();
  resetCheck();
});

// Editing the list after a check means it must be checked again
$("text").addEventListener("input", resetCheck);
$("checkBtn").addEventListener("click", () => run(false));
$("importBtn").addEventListener("click", () => {
  if (checkedText === null || checkedText !== $("text").value) { resetCheck(); show("Check the list again first.", true); return; }
  if (confirm("Import these students now?")) run(true);
});

(async function () {
  try {
    const r = await apiFetch("/api/admin/classes");
    if (!r.ok) return;
    const list = await r.json();
    $("classNote").textContent = list.length
      ? "Class names you can use: " + list.map((c) => c.name).join(", ") + "."
      : "Add your classes first (Manage → Classes).";
  } catch (e) {}
})();
