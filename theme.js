/* 網站配色：預設暗色，首頁可以切成淺色，選擇記在這個瀏覽器（localStorage），每一頁都套用 */
(function () {
  var KEY = "ianTheme";
  function apply(t) {
    if (t === "light") document.documentElement.setAttribute("data-theme", "light");
    else document.documentElement.removeAttribute("data-theme");
  }
  try { apply(localStorage.getItem(KEY)); } catch (e) {}
  window.ianTheme = {
    get: function () { return document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark"; },
    set: function (t) { apply(t); try { localStorage.setItem(KEY, t); } catch (e) {} }
  };
})();
