const $ = (id) => document.getElementById(id);

function show(id, text, isError) {
  const m = $(id);
  m.textContent = text;
  m.className = isError ? "msg error" : "msg";
  m.hidden = false;
}

$("askForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  $("msg1").hidden = true;
  const email = $("email").value.trim();
  if (!email) { show("msg1", "Enter your email.", true); return; }
  $("askBtn").disabled = true;
  try {
    const r = await fetch(API_URL + "/api/forgot", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email })
    });
    if (r.status === 429) { show("msg1", "Too many requests. Try again later.", true); return; }
    show("msg1", "If that email belongs to a staff account, a code has been sent. If nothing arrives within a few minutes, ask an admin to reset your password.", false);
  } catch {
    show("msg1", "Can't reach the server. Try again shortly.", true);
  } finally {
    $("askBtn").disabled = false;
  }
});

$("resetForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  $("msg2").hidden = true;
  const email = $("email").value.trim();
  const code = $("code").value.trim();
  const password = $("password").value;
  const confirm = $("confirm").value;
  if (!email || !code || !password) { show("msg2", "Enter your email above, then the code and a new password.", true); return; }
  if (password !== confirm) { show("msg2", "The passwords do not match.", true); return; }
  $("resetBtn").disabled = true;
  try {
    const r = await fetch(API_URL + "/api/reset", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, code, password })
    });
    if (r.status === 429) { show("msg2", "Too many attempts. Try again later.", true); return; }
    const d = await r.json().catch(() => ({}));
    if (!r.ok) { show("msg2", d.error || "Could not reset the password.", true); return; }
    show("msg2", "Password changed. Redirecting to sign in…", false);
    setTimeout(() => { location.href = "login.html"; }, 1500);
  } catch {
    show("msg2", "Can't reach the server. Try again shortly.", true);
  } finally {
    $("resetBtn").disabled = false;
  }
});
