(function () {
  const loggedIn = !!sessionStorage.getItem("school_token");
  const parentIn = !!sessionStorage.getItem("parent_token");
  const page = location.pathname.split("/").pop() || "index.html";

  function el(tag, attrs, text) {
    const e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(k => e.setAttribute(k, attrs[k]));
    if (text) e.textContent = text;
    return e;
  }

  function link(label, href, cls) {
    const a = el("a", { href: href, class: cls || "" }, label);
    if (page === href) a.setAttribute("aria-current", "page");
    return a;
  }

  function signOutButton(id, key) {
    const out = el("button", { class: "theme-btn", id: id, type: "button" }, "Sign out");
    out.addEventListener("click", () => {
      sessionStorage.removeItem(key);
      location.href = "index.html";
    });
    return out;
  }

  const skip = el("a", { class: "skip", href: "#main" }, "Skip to content");

  const header = el("header", { class: "site-header" });
  header.append(link(SCHOOL_NAME, "index.html", "brand"));
  header.append(el("button", {
    class: "menu-btn", id: "menuBtn", type: "button",
    "aria-expanded": "false", "aria-controls": "navMenu", "aria-label": "Menu"
  }, "☰"));

  const nav = el("nav", { id: "navMenu" });
  nav.append(
    link("About", "about.html"),
    link("Classes", "classes.html"),
    link("News", "news.html")
  );
  if (loggedIn) {
    nav.append(link("Staff area", "dashboard.html", "btn-outline"));
    nav.append(link("Password", "account.html"));
    nav.append(signOutButton("signOut", "school_token"));
  } else if (parentIn) {
    nav.append(link("Parent portal", "portal.html", "btn-outline"));
    nav.append(signOutButton("signOut", "parent_token"));
  } else {
    nav.append(link("Parent sign in", "parent-login.html"));
    nav.append(link("Staff sign in", "login.html", "btn-outline"));
  }
  nav.append(el("button", { class: "theme-btn", id: "themeBtn", type: "button" }, "Theme"));
  header.append(nav);

  const footer = el("footer", {}, "© " + new Date().getFullYear() + " " + SCHOOL_NAME + ". " + SCHOOL_CONTACT);

  document.body.prepend(skip, header);
  document.body.append(footer);
})();
