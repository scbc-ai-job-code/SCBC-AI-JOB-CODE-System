(function () {
  document.querySelectorAll("[data-toggle]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var el = document.querySelector(btn.getAttribute("data-toggle"));
      if (el) el.classList.toggle("open");
    });
  });
  document.querySelectorAll(".flash button").forEach(function (b) {
    b.addEventListener("click", function () { b.parentElement.remove(); });
  });
  setTimeout(function () {
    document.querySelectorAll(".flash.success,.flash.info").forEach(function (f) { f.remove(); });
  }, 6000);
  document.querySelectorAll("form[data-confirm]").forEach(function (f) {
    f.addEventListener("submit", function (e) {
      if (!window.confirm(f.getAttribute("data-confirm"))) e.preventDefault();
    });
  });
  document.querySelectorAll("form").forEach(function (f) {
    f.addEventListener("submit", function () {
      f.querySelectorAll("button[type=submit]").forEach(function (b) {
        setTimeout(function () { b.disabled = true; }, 0);
      });
    });
  });
})();
(function () {
  document.querySelectorAll("[data-toggle-password]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var input = document.querySelector(btn.getAttribute("data-toggle-password"));
      if (!input) return;
      var show = input.type === "password";
      input.type = show ? "text" : "password";
      btn.textContent = show ? "Hide" : "Show";
      btn.setAttribute("aria-pressed", show ? "true" : "false");
      btn.setAttribute("aria-label", show ? "Hide password" : "Show password");
    });
  });
})();
(function () {
  var form = document.querySelector("[data-pay-form]");
  if (!form) return;
  var infos = form.querySelectorAll("[data-method-info]");
  var ref = form.querySelector("[data-reference-field]");
  function update() {
    var checked = form.querySelector("input[name=method]:checked");
    var v = checked ? checked.value : "";
    infos.forEach(function (i) { i.hidden = i.getAttribute("data-method-info") !== v; });
    if (ref) ref.hidden = v === "Cash at Office";
  }
  form.querySelectorAll("input[name=method]").forEach(function (r) { r.addEventListener("change", update); });
  update();
})();
