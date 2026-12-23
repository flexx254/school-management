const form = document.getElementById("loginForm");
const msg = document.getElementById("msg");
const btn = document.getElementById("loginBtn");

if (sessionStorage.getItem("parent_token")) location.replace("portal.html");

function showError(text) {
  msg.textContent = text;
  msg.hidden = false;
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  msg.hidden = true;
  const phone = document.getElementById("phone").value.trim();
  const password = document.getElementById("password").value;
  if (!phone || !password) { showError("Enter your phone number and password."); return; }

  btn.disabled = true;
  btn.textContent = "Signing in…";
  try {
    const r = await fetch(API_URL + "/api/parent/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phone, password })
    });
    if (r.status === 429) { showError("Too many attempts. Wait a minute and try again."); return; }
    if (!r.ok) { showError("Invalid phone number or password."); return; }
    const data = await r.json();
    sessionStorage.setItem("parent_token", data.token);
    location.href = "portal.html";
  } catch {
    showError("Can't reach the server. Try again shortly.");
  } finally {
    btn.disabled = false;
    btn.textContent = "Sign in";
  }
});
