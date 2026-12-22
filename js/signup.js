const form = document.getElementById("signupForm");
const msg = document.getElementById("msg");
const btn = document.getElementById("signupBtn");

function show(text, isError) {
  msg.textContent = text;
  msg.className = isError ? "msg error" : "msg";
  msg.hidden = false;
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  msg.hidden = true;
  const code = document.getElementById("code").value;
  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;
  const confirm = document.getElementById("confirm").value;

  if (!code || !email || !password) { show("Fill in every field.", true); return; }
  if (password !== confirm) { show("The passwords do not match.", true); return; }

  btn.disabled = true;
  btn.textContent = "Creating…";
  try {
    const r = await fetch(API_URL + "/api/signup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code, email, password })
    });
    if (r.status === 429) { show("Too many attempts. Try again in an hour.", true); return; }
    const data = await r.json().catch(() => ({}));
    if (!r.ok) { show(data.error || "Could not create the account.", true); return; }
        if (data.status === "pending") {
      show("Account created. An admin has been emailed and must approve it before you can sign in.", false);
      form.reset();
      return;
    }
    show("Account created. Redirecting to sign in…", false);
    setTimeout(() => { location.href = "login.html"; }, 1500);
  } catch {
    show("Can't reach the server. Try again shortly.", true);
  } finally {
    btn.disabled = false;
    btn.textContent = "Create account";
  }
});
