const form = document.getElementById("resetForm");
const msg = document.getElementById("msg");
const btn = document.getElementById("resetBtn");

function show(text, isError) {
  msg.textContent = text;
  msg.className = isError ? "msg error" : "msg";
  msg.hidden = false;
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  msg.hidden = true;
  const phone = document.getElementById("phone").value.trim();
  const code = document.getElementById("code").value.trim();
  const password = document.getElementById("password").value;
  const confirm = document.getElementById("confirm").value;
  if (!phone || !code || !password) { show("Fill in every field.", true); return; }
  if (password !== confirm) { show("The passwords do not match.", true); return; }

  btn.disabled = true;
  try {
    const r = await fetch(API_URL + "/api/parent/reset", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phone, code, password })
    });
    if (r.status === 429) { show("Too many attempts. Try again later.", true); return; }
    const d = await r.json().catch(() => ({}));
    if (!r.ok) { show(d.error || "Could not reset the password.", true); return; }
    show("Password changed. Redirecting to sign in…", false);
    setTimeout(() => { location.href = "parent-login.html"; }, 1500);
  } catch {
    show("Can't reach the server. Try again shortly.", true);
  } finally {
    btn.disabled = false;
  }
});
