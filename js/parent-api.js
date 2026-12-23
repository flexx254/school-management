function parentToken() {
  return sessionStorage.getItem("parent_token");
}

function requireParent() {
  if (!parentToken()) location.replace("parent-login.html");
}

async function parentFetch(path, options) {
  options = options || {};
  const headers = Object.assign({ Authorization: "Bearer " + parentToken() }, options.headers || {});
  if (options.body) headers["Content-Type"] = "application/json";
  const r = await fetch(API_URL + path, Object.assign({}, options, { headers }));
  if (r.status === 401 || r.status === 422) {
    sessionStorage.removeItem("parent_token");
    location.replace("parent-login.html");
    throw new Error("Session expired");
  }
  return r;
}
