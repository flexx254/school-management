requireLogin();

const LABELS = [
  ["students", "Students"],
  ["teachers", "Teachers"],
  ["classes", "Classes"],
  ["news", "News posts"]
];
const box = document.getElementById("stats");

function isAdmin() {
  try {
    let p = schoolToken().split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    p += "=".repeat((4 - (p.length % 4)) % 4);
    return JSON.parse(atob(p)).role === "admin";
  } catch (e) { return false; }
}

function card(href, big, label) {
  const a = document.createElement("a");
  a.className = "stat";
  a.href = href;
  const b = document.createElement("b");
  b.textContent = big;
  const s = document.createElement("span");
  s.textContent = label;
  a.append(b, s);
  return a;
}

async function load() {
  try {
    const r = await apiFetch("/api/stats");
    if (!r.ok) throw new Error("Request failed");
    const data = await r.json();
    box.textContent = "";
    LABELS.forEach(([key, label]) => {
      box.appendChild(card("manage.html?r=" + key, data[key], label));
    });
    if (isAdmin()) box.appendChild(card("admin.html", "Admin", "Attendance and staff"));
  } catch (e) {
    if (e.message !== "Session expired") {
      box.textContent = "Could not load the numbers. Try again shortly.";
    }
  }
}
load();
