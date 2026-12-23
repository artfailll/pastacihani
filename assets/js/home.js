/* Pastacihanı anasayfa: yazı formu, kategori dizini, sadakat indirimi penceresi, uygulama indirme */
(function () {
  "use strict";
  /* Diğer dillerde /assets/js/dil-*.js çevirir; Türkçe sayfada metin olduğu gibi kalır */
  var T = window.pcT || function (s, v) { return s.replace(/\{(\w+)\}/g, function (_, k) { return v[k]; }); };
  var MSJ = window.pcMsj || T;

  /* ---------- "Pastanın üstüne ne yazalım?" -> WhatsApp mesajı ---------- */
  (function yazi() {
    var f = document.getElementById("yaziForm"), i = document.getElementById("yaziInput");
    if (!f || !i) return;
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      var t = i.value.trim();
      var m = t ? MSJ("Merhaba Pastacihanı, pastanın üstüne şunu yazdırmak istiyorum: \"{yazi}\"", { yazi: t }) : MSJ("Merhaba Pastacihanı, pasta siparişi vermek istiyorum.", {});
      window.open("https://wa.me/905548106301?text=" + encodeURIComponent(m), "_blank", "noopener");
    });
  })();

  /* ---------- kategori dizini: üzerine gelince fotoğraf, güncel tasarım sayısı ---------- */
  (function dizin() {
    var d = document.getElementById("dizin"), foto = document.getElementById("dizinFoto");
    if (!d || !foto) return;
    d.querySelectorAll("a").forEach(function (a) {
      if (a.dataset.foto) a.style.setProperty("--foto", 'url("' + a.dataset.foto + '")');
      var goster = function () { if (a.dataset.foto) foto.src = a.dataset.foto; };
      a.addEventListener("mouseenter", goster);
      a.addEventListener("focus", goster);
      if (a.dataset.kat && window.cldList) window.cldList(a.dataset.kat).then(function (l) { if (l.length) a.querySelector("span").textContent = T("{n} tasarım", { n: l.length }); });
    });
  })();

  /* ---------- yönetimden yüklenen giriş videosu ---------- */
  (function video() {
    var kutu = document.querySelector(".giris-foto[data-video]");
    if (!kutu) return;
    var baglanti = navigator.connection || {};
    if (matchMedia("(prefers-reduced-motion:reduce)").matches || baglanti.saveData) return;
    window.pcGirisVideosu = function (adres) {
      var eski = kutu.querySelector("video"), dugme = kutu.querySelector(".video-dur");
      if (eski) eski.remove();
      if (dugme) dugme.remove();
      if (!adres) return;
      var v = document.createElement("video");
      v.className = "giris-video"; v.muted = true; v.defaultMuted = true; v.loop = true; v.autoplay = true; v.playsInline = true;
      v.setAttribute("playsinline", ""); v.setAttribute("muted", ""); v.setAttribute("aria-hidden", "true"); v.preload = "auto"; v.tabIndex = -1;
      v.style.opacity = 0;                                 /* oynamaya başlayana kadar kapak fotoğrafı görünür */
      var b = document.createElement("button");
      b.type = "button"; b.className = "video-dur"; b.hidden = true;
      var ciz = function () {
        var d = v.paused;
        b.setAttribute("aria-label", d ? T("Videoyu oynat", {}) : T("Videoyu durdur", {}));
        b.innerHTML = d ? '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4v16l13-8z"/></svg>' : '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg>';
      };
      b.addEventListener("click", function () { if (v.paused) v.play().catch(function () {}); else v.pause(); });
      v.addEventListener("playing", function () { v.style.opacity = ""; b.hidden = false; ciz(); });
      v.addEventListener("pause", ciz);
      v.addEventListener("error", function () { v.remove(); b.remove(); });
      v.src = adres;
      kutu.append(v, b);
      var p = v.play(); if (p && p.catch) p.catch(function () {});
    };
    window.pcGirisVideosu(innerWidth < 760 ? kutu.dataset.videoKucuk || kutu.dataset.video : kutu.dataset.video);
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
      var done = function () { copy.textContent = T("Kopyalandı", {}); setTimeout(function () { copy.textContent = T("Kopyala", {}); }, 1800); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(code).then(done, done);
      else done();
    });
    // İlk ziyarette (3 günde bir), ziyaretçi sayfayı gördükten sonra göster
    // Girişteki pasta animasyonunu ve yazı yazan ziyaretçiyi bölmez.
    function sirasiGelince() {
      var a = document.activeElement;
      if (!modal.hidden) return;
      if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) { setTimeout(sirasiGelince, 8000); return; }
      open();
    }
    if (!seenRecently()) setTimeout(sirasiGelince, document.querySelector("[data-pasta]") ? 15000 : 6000);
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
        if (p.userChoice) p.userChoice.then(function (c) { if (c && c.outcome === "accepted") btn.textContent = T("Yüklendi", {}); });
      } else if (ios) {
        document.getElementById("appIos").hidden = false;
        if (note) note.textContent = T("iPhone'da üç adımda ana ekrana ekleyin:", {});
      } else if (note) {
        note.textContent = T("Tarayıcı menüsünden (⋮) \"Uygulamayı yükle\" veya \"Ana ekrana ekle\"yi seçin.", {});
      }
    });
    window.addEventListener("appinstalled", function () { btn.textContent = T("Yüklendi", {}); btn.disabled = true; });
  })();
})();
