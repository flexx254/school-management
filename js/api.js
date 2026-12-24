function schoolToken() {
  return sessionStorage.getItem("school_token");
}

function requireLogin() {
  if (!schoolToken()) location.replace("login.html");
}

async function apiFetch(path, options) {
  options = options || {};
  const headers = Object.assign({ Authorization: "Bearer " + schoolToken() }, options.headers || {});
  if (options.body) headers["Content-Type"] = "application/json";
  const r = await fetch(API_URL + path, Object.assign({}, options, { headers }));
  if (r.status === 401 || r.status === 422) {
    sessionStorage.removeItem("school_token");
    location.replace("login.html");
    throw new Error("Session expired");
  }
  // An admin reset this password: the user must choose their own first
  if (r.status === 403 && !location.pathname.endsWith("account.html")) {
    let d = null;
    try { d = await r.clone().json(); } catch (e) {}
    if (d && d.code === "must_change") {
      location.replace("account.html?first=1");
      throw new Error("Session expired");
    }
  }
  return r;
}
