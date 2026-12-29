(function () {
  const $ = (id) => document.getElementById(id);

  window.renderReports = async function (sid) {
    const note = $("repNote");
    const box = $("repCard");
    const sel = $("repTerm");
    box.textContent = "";
    note.textContent = "";
    try {
      const r = await parentFetch("/api/parent/children/" + sid + "/reports");
      if (!r.ok) throw new Error("Could not load report cards.");
      const list = await r.json();
      const keep = sel.value;
      sel.textContent = "";
      list.forEach((x) => {
        const o = document.createElement("option");
        o.value = x.term_id;
        o.textContent = x.term + (x.class_name ? " · " + x.class_name : "");
        sel.appendChild(o);
      });
      if (!list.length) {
        note.textContent = "No report cards have been published yet.";
        $("repPrint").hidden = true;
        return;
      }
      $("repPrint").hidden = false;
      if (keep && list.some((x) => String(x.term_id) === keep)) sel.value = keep;
      const c = await parentFetch("/api/parent/children/" + sid + "/reports/" + sel.value);
      if (!c.ok) throw new Error("Could not load that report card.");
      renderReportCard(box, await c.json());
    } catch (e) {
      if (e.message !== "Session expired") note.textContent = e.message;
    }
  };

  $("repTerm").addEventListener("change", () => window.renderReports($("child").value));

  // Opens the clean page that prints and downloads like the staff version
  $("repPrint").addEventListener("click", () => {
    const term = $("repTerm").value;
    if (!term) return;
    location.href = "parent-report.html?s=" + encodeURIComponent($("child").value) + "&t=" + encodeURIComponent(term);
  });
})();
