(function () {
  var STORAGE_KEY = "borde-lang";

  function readSavedLang() {
    try {
      return (
        window.localStorage.getItem(STORAGE_KEY) ||
        window.localStorage.getItem("ig-frame-studio-lang")
      );
    } catch (e) {
      return null;
    }
  }

  function saveLang(lang) {
    try {
      window.localStorage.setItem(STORAGE_KEY, lang);
    } catch (e) {
      // Ignore when storage is blocked in private/sandboxed frames
    }
  }

  function getInitialLang() {
    try {
      var params = new URLSearchParams(window.location.search);
      var q = params.get("lang");
      if (q === "en" || q === "es") return q;
    } catch (e) {
      // Ignore restricted location access
    }
    var saved = readSavedLang();
    if (saved === "en" || saved === "es") return saved;
    return (navigator.language || "en").toLowerCase().startsWith("es")
      ? "es"
      : "en";
  }

  function applyLang(lang) {
    document.documentElement.lang = lang;
    saveLang(lang);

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
