(function () {
  var t;
  try { t = localStorage.getItem("theme"); } catch (e) {}
  if (["light", "dark", "forest"].indexOf(t) === -1) {
    t = matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  document.documentElement.setAttribute("data-theme", t);
})();
