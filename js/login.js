const form = document.getElementById("loginForm");
const msg = document.getElementById("msg");
const btn = document.getElementById("loginBtn");

if (sessionStorage.getItem("school_token")) location.replace("dashboard.html");

function showError(text) {
  msg.textContent = text;
  msg.hidden = false;
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  msg.hidden = true;
  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;
  if (!email || !password) { showError("Enter your email and password."); return; }

  btn.disabled = true;
  btn.textContent = "Signing in…";
  try {
    const r = await fetch(API_URL + "/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password })
    });
    if (r.status === 429) { showError("Too many attempts. Wait a minute and try again."); return; }
        if (r.status === 403) {
      const d = await r.json().catch(() => ({}));
      showError(d.error || "Your account can't sign in yet.");
      return;
    }
    if (!r.ok) { showError("Invalid email or password."); return; }   
    const data = await r.json();
        sessionStorage.setItem("school_token", data.token);
    location.href = data.must_change ? "account.html?first=1" : "dashboard.html";
  } catch {
    showError("Can't reach the server. Try again shortly.");
  } finally {
    btn.disabled = false;
    btn.textContent = "Sign in";
  }
});
