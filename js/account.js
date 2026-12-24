requireLogin();

const form = document.getElementById("pwForm");
const msg = document.getElementById("msg");
const btn = document.getElementById("saveBtn");

if (new URLSearchParams(location.search).get("first") === "1") {
  document.getElementById("intro").textContent =
    "An admin reset your password. Choose your own to continue. Type the temporary password you were given as the current password.";
}

function show(text, isError) {
  msg.textContent = text;
  msg.className = isError ? "msg error" : "msg";
  msg.hidden = false;
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  msg.hidden = true;
  const current = document.getElementById("current").value;
  const password = document.getElementById("password").value;
  const confirm = document.getElementById("confirm").value;
  if (!current || !password) { show("Fill in every field.", true); return; }
  if (password !== confirm) { show("The new passwords do not match.", true); return; }

  btn.disabled = true;
  try {
    const r = await apiFetch("/api/me/password", {
      method: "POST", body: JSON.stringify({ current, password })
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) { show(d.error || "Could not change the password.", true); return; }
    show("Password changed. Taking you to the staff area…", false);
    form.reset();
    setTimeout(() => { location.href = "dashboard.html"; }, 1200);
  } catch (e2) {
    if (e2.message !== "Session expired") show("Can't reach the server. Try again shortly.", true);
  } finally {
    btn.disabled = false;
  }
});
