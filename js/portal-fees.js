(function () {
  const $ = (id) => document.getElementById(id);
  const KSH = (n) => "KSh " + Number(n || 0).toLocaleString("en-KE");
  let termsLoaded = false;

  function make(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined && text !== null) e.textContent = String(text);
    return e;
  }

  function row(values, nums) {
    const tr = make("tr");
    values.forEach((v, i) => tr.appendChild(make("td", nums && nums.includes(i) ? "num" : "", v)));
    return tr;
  }

  function empty(tbody, cols, text) {
    const tr = make("tr");
    const td = make("td", "empty", text);
    td.colSpan = cols;
    tr.appendChild(td);
    tbody.appendChild(tr);
  }

  async function json(path) {
    const r = await parentFetch(path);
    if (!r.ok) {
      let m = "Could not load the fees.";
      try { m = (await r.json()).error || m; } catch (e) {}
      throw new Error(m);
    }
    return r.json();
  }

  window.renderFees = async function (sid) {
    const note = $("feeNote");
    note.textContent = "";
    try {
      if (!termsLoaded) {
        const t = await json("/api/parent/terms");
        const sel = $("feeTerm");
        sel.textContent = "";
        t.terms.forEach((x) => {
          const o = make("option", "", x.name);
          o.value = x.id;
          sel.appendChild(o);
        });
        if (t.current) sel.value = t.current;
        termsLoaded = true;
      }
      const term = $("feeTerm").value;
      const stats = $("feeStats");
      const items = $("feeItems");
      const pays = $("feePays");
      const struct = $("feeStruct");
      stats.textContent = "";
      items.textContent = "";
      pays.textContent = "";
      struct.textContent = "";
      if (!term) { note.textContent = "No term has been set up yet."; return; }
      const d = await json("/api/parent/children/" + sid + "/fees?term=" + encodeURIComponent(term));

      [[KSH(d.total), "Charged"], [KSH(d.paid), "Paid"], [KSH(d.balance), "Balance this term"],
       [KSH(d.previous_balance), "Arrears from earlier terms"], [KSH(d.due), "Total due"]].forEach(([big, label]) => {
        const s = make("div", "stat");
        s.append(make("b", label === "Total due" && d.due > 0 ? "due" : "", big), make("span", "", label));
        stats.appendChild(s);
      });

      note.textContent = d.items.length
        ? "Balances update when the school office records a payment. Tap a receipt number to print or download it."
        : "No fees have been charged for " + d.term.name + " yet.";

      if (!d.structure.length) empty(struct, 4, "The school hasn't published this term's fees yet.");
      d.structure.forEach((e) => struct.appendChild(
        row([e.category, KSH(e.amount), e.kind === "optional" ? "Optional" : "Compulsory", e.charged ? "Yes" : "No"], [1])));

      if (!d.items.length) empty(items, 4, "No fees this term.");
      d.items.forEach((i) => items.appendChild(row([i.category, KSH(i.amount), KSH(i.paid), KSH(i.balance)], [1, 2, 3])));

      if (!d.payments.length) empty(pays, 6, "No payments received this term.");
      d.payments.forEach((p) => {
        const tr = make("tr");
        const first = make("td");
        const a = make("a", "receipt-link", p.receipt);
        a.title = "Open receipt";
        a.href = "receipt.html?as=parent&s=" + encodeURIComponent(sid) + "&p=" + encodeURIComponent(p.id);
        first.appendChild(a);
        tr.appendChild(first);
        [p.paid_on, p.category, p.method || "–", p.reference || "–"].forEach((v) => tr.appendChild(make("td", "", v)));
        tr.appendChild(make("td", "num", KSH(p.amount)));
        pays.appendChild(tr);
      });
    } catch (e) {
      if (e.message !== "Session expired") note.textContent = e.message;
    }
  };

  $("feeTerm").addEventListener("change", () => window.renderFees($("child").value));
})();
