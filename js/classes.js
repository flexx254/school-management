async function loadClasses() {
  const box = document.getElementById("classList");
  try {
    const r = await fetch(API_URL + "/api/classes");
    if (!r.ok) throw new Error("Request failed");
    const list = await r.json();
    box.textContent = "";
    if (!list.length) { box.textContent = "No classes listed yet."; return; }
    list.forEach(c => {
      const a = document.createElement("article");
      a.className = "card";
      const h = document.createElement("h2");
      h.textContent = c.name;
      const p = document.createElement("p");
      p.textContent = [
        c.teacher ? "Teacher: " + c.teacher : "",
        c.room ? "Room: " + c.room : "",
        c.schedule ? "When: " + c.schedule : ""
      ].filter(Boolean).join("\n");
      a.append(h, p);
      box.appendChild(a);
    });
  } catch {
    box.textContent = "Classes are unavailable right now.";
  }
}
loadClasses();
