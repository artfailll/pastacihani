/* Pastacihanı anasayfa: video montaj, sadakat indirimi penceresi, uygulama indirme */
(function () {
  "use strict";
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- giriş videosu: üç klip arka arkaya, yumuşak geçiş ---------- */
  (function montage() {
    var clips = [].slice.call(document.querySelectorAll(".vh-clip"));
    var steps = [].slice.call(document.querySelectorAll(".vh-steps span"));
    if (!clips.length || reduce) return;
    var conn = navigator.connection || {};
    var q = (window.innerWidth < 760 || conn.saveData) ? "360" : "720";
    var MAX = 6500; // her klip en fazla bu kadar ms gösterilir
    var i = 0, timer = null;

    function load(v) {
      if (!v.src) { v.src = "/assets/video/" + v.dataset.src + "-" + q + ".mp4"; v.preload = "auto"; }
    }
    function show(n) {
      var cur = clips[i], nxt = clips[n];
      load(nxt);
      nxt.currentTime = 0;
      var p = nxt.play(); if (p && p.catch) p.catch(function () {});
      nxt.classList.add("on");
      if (cur !== nxt) setTimeout(function () { cur.classList.remove("on"); cur.pause(); }, 900);
      steps.forEach(function (s, k) { s.classList.toggle("on", k === n); });
      i = n;
      load(clips[(n + 1) % clips.length]);
      clearTimeout(timer);
      timer = setTimeout(next, MAX);
    }
    function next() { show((i + 1) % clips.length); }
    clips.forEach(function (v) { v.addEventListener("ended", function () { if (v === clips[i]) next(); }); });

    // Sayfa görünür değilken oynatma; görünür olunca kaldığı yerden
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) { clearTimeout(timer); clips[i].pause(); }
      else { var p = clips[i].play(); if (p && p.catch) p.catch(function () {}); timer = setTimeout(next, MAX); }
    });
    load(clips[0]);
    show(0);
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
      setTimeout(function () { modal.hidden = true; }, 250);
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
    // Girer girmez: ilk ziyarette (3 günde bir) kısa bir gecikmeyle göster
    if (!seenRecently()) setTimeout(open, 1400);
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
