async function loadNews() {
  const box = document.getElementById("newsList");
  try {
    const r = await fetch(API_URL + "/api/news");
    if (!r.ok) throw new Error("Request failed");
    const news = await r.json();
    box.textContent = "";
    if (!news.length) { box.textContent = "Nothing posted yet."; return; }
    news.forEach(n => {
      const a = document.createElement("article");
      a.className = "card";
      const s = document.createElement("small");
      s.textContent = n.created_at.slice(0, 10);
      const h = document.createElement("h2");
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
loadNews();
