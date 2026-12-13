requireLogin();

const LABELS = [
  ["students", "Students"],
  ["teachers", "Teachers"],
  ["classes", "Classes"],
  ["news", "News posts"]
];
const box = document.getElementById("stats");

async function load() {
  try {
    const r = await apiFetch("/api/stats");
    if (!r.ok) throw new Error("Request failed");
    const data = await r.json();
    box.textContent = "";
    LABELS.forEach(([key, label]) => {
      const a = document.createElement("a");
      a.className = "stat";
      a.href = "manage.html?r=" + key;
      const b = document.createElement("b");
      b.textContent = data[key];
      const s = document.createElement("span");
      s.textContent = label;
      a.append(b, s);
      box.appendChild(a);
    });
  } catch (e) {
    if (e.message !== "Session expired") {
      box.textContent = "Could not load the numbers. Try again shortly.";
    }
  }
}
load();
