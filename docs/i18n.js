(function () {
  function getInitialLang() {
    var params = new URLSearchParams(window.location.search);
    var q = params.get("lang");
    if (q === "en" || q === "es") return q;
    var saved = window.localStorage.getItem("ig-frame-studio-lang");
    if (saved === "en" || saved === "es") return saved;
    return (navigator.language || "en").toLowerCase().startsWith("es")
      ? "es"
      : "en";
  }

  function applyLang(lang) {
    document.documentElement.lang = lang;
    window.localStorage.setItem("ig-frame-studio-lang", lang);

    document.querySelectorAll("[data-en][data-es]").forEach(function (el) {
      el.innerHTML = el.getAttribute("data-" + lang);
    });

    document.querySelectorAll("[data-lang-btn]").forEach(function (btn) {
      btn.classList.toggle("active", btn.getAttribute("data-lang-btn") === lang);
    });

    document.querySelectorAll("a[data-preserve-lang]").forEach(function (link) {
      var base = link.getAttribute("data-preserve-lang");
      link.setAttribute("href", base + "?lang=" + lang);
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    var initial = getInitialLang();
    applyLang(initial);

    document.querySelectorAll("[data-lang-btn]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        applyLang(btn.getAttribute("data-lang-btn"));
      });
    });
  });
})();
