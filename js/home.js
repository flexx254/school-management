const TT = [["Maths","ink"],["Science","chalk"],["English","bus"],["Art","mist"],["Music","mist"],
["English","bus"],["Maths","ink"],["History","mist"],["Science","chalk"],["PE","soft"],
["Science","chalk"],["Art","mist"],["Maths","ink"],["English","bus"],["Drama","mist"],
["PE","soft"],["History","mist"],["Music","mist"],["Maths","ink"],["Science","chalk"]];

const cells = document.getElementById("cells");
TT.forEach(([name, c]) => {
  const d = document.createElement("div");
  d.className = "c-" + c;
  d.textContent = name;
  cells.appendChild(d);
});

async function get(path) {
  const r = await fetch(API_URL + path);
  if (!r.ok) throw new Error("Request failed");
  return r.json();
}

async function loadNews() {
  const box = document.getElementById("newsList");
  try {
    const news = await get("/api/news?limit=3");
    box.textContent = "";
    if (!news.length) { box.textContent = "No news yet."; return; }
    news.forEach(n => {
      const a = document.createElement("article");
      a.className = "card";
      const s = document.createElement("small");
      s.textContent = n.created_at.slice(0, 10);
      const h = document.createElement("h3");
      h.textContent = n.title;
      const p = document.createElement("p");
      p.textContent = n.body || "";
      a.append(s, h, p);
      box.appendChild(a);
    });
  } catch {
    box.textContent = "News is unavailable right now.";
  }
}

async function loadTeachers() {
  try {
    const list = await get("/api/teachers?limit=4");
    if (!list.length) return;
    const ul = document.getElementById("teacherList");
    list.forEach(t => {
      const li = document.createElement("li");
      const b = document.createElement("b");
      b.textContent = t.full_name;
      const s = document.createElement("span");
      s.textContent = t.subject || "";
      li.append(b, s);
      ul.appendChild(li);
    });
    document.getElementById("teachersSection").hidden = false;
  } catch {}
}

loadNews();
loadTeachers();
