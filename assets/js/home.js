/* Pastacihanı anasayfa: yazı formu, kategori dizini, sadakat indirimi penceresi, uygulama indirme */
(function () {
  "use strict";

  /* ---------- "Pastanın üstüne ne yazalım?" -> WhatsApp mesajı ---------- */
  (function yazi() {
    var f = document.getElementById("yaziForm"), i = document.getElementById("yaziInput");
    if (!f || !i) return;
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      var t = i.value.trim();
      var m = t ? "Merhaba Pastacihanı, pastanın üstüne şunu yazdırmak istiyorum:\n\"" + t + "\"" : "Merhaba Pastacihanı, pasta siparişi vermek istiyorum.";
      window.open("https://wa.me/905548106301?text=" + encodeURIComponent(m), "_blank", "noopener");
    });
  })();

  /* ---------- kategori dizini: üzerine gelince fotoğraf, güncel tasarım sayısı ---------- */
  (function dizin() {
    var d = document.getElementById("dizin"), foto = document.getElementById("dizinFoto");
    if (!d || !foto) return;
    d.querySelectorAll("a").forEach(function (a) {
      var goster = function () { if (a.dataset.foto) foto.src = a.dataset.foto; };
      a.addEventListener("mouseenter", goster);
      a.addEventListener("focus", goster);
      if (a.dataset.kat && window.cldList) window.cldList(a.dataset.kat).then(function (l) { if (l.length) a.querySelector("span").textContent = l.length + " tasarım"; });
    });
  })();

  /* ---------- sadakat indirimi penceresi ---------- */
  (function promo() {
    var modal = document.getElementById("promoModal");
    if (!modal) return;
    var KEY = "pc_promo_seen", DAYS = 3, lastFocus = null;
    function seenRecently() { try { var t = +localStorage.getItem(KEY); return t && Date.now() - t < DAYS * 864e5; } catch (e) { return false; } }
    function open() {
      lastFocus = document.activeElement;
      modal.hidden = false;
      requestAnimationFrame(function () { modal.classList.add("on"); });
      document.documentElement.style.overflow = "hidden";
      var x = modal.querySelector(".pm-x"); if (x) x.focus();
      try { localStorage.setItem(KEY, String(Date.now())); } catch (e) {}
    }
    function close() {
      modal.classList.remove("on");
      document.documentElement.style.overflow = "";
      modal.hidden = true;
      if (lastFocus && lastFocus.focus) lastFocus.focus();
    }
    document.addEventListener("click", function (e) {
      if (e.target.closest("[data-open-promo]")) { e.preventDefault(); open(); }
      else if (e.target.closest("[data-close-promo]") || e.target === modal) close();
    });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !modal.hidden) close(); });
    var copy = document.getElementById("promoCopy");
    if (copy) copy.addEventListener("click", function () {
      var code = "PASTACIHANIM";
      var done = function () { copy.textContent = "Kopyalandı"; setTimeout(function () { copy.textContent = "Kopyala"; }, 1800); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(code).then(done, done);
      else done();
    });
    // İlk ziyarette (3 günde bir), ziyaretçi sayfayı gördükten sonra göster
    if (!seenRecently()) setTimeout(open, 6000);
  })();

  /* ---------- uygulama indirme ---------- */
  (function app() {
    var sec = document.getElementById("uygulama");
    var btn = document.getElementById("appInstall");
    if (!sec || !btn) return;
    var standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
    if (standalone) { sec.hidden = true; return; }
    var ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    var note = document.getElementById("appNote");
    btn.addEventListener("click", function () {
      var p = window.__pcInstallPrompt;
      if (p) {
        window.__pcInstallPrompt = null;
        p.prompt();
        if (p.userChoice) p.userChoice.then(function (c) { if (c && c.outcome === "accepted") btn.textContent = "Yüklendi"; });
      } else if (ios) {
        document.getElementById("appIos").hidden = false;
        if (note) note.textContent = "iPhone'da üç adımda ana ekrana ekleyin:";
      } else if (note) {
        note.textContent = "Tarayıcı menüsünden (⋮) \"Uygulamayı yükle\" veya \"Ana ekrana ekle\"yi seçin.";
      }
    });
    window.addEventListener("appinstalled", function () { btn.textContent = "Yüklendi"; btn.disabled = true; });
  })();
})();
