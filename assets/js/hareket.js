/* Animasyonlu şablonların hareketleri: sahne, konfeti, akis.
   İlke: sayfa bu betik olmadan da eksiksizdir. Öğeler ancak betik kurulduktan sonra
   gizlenip açılır; ziyaretçi "hareketi azalt" seçtiyse hiçbiri çalışmaz. */
(function () {
  "use strict";
  var kok = document.documentElement, sablon = kok.dataset.sablon;
  if (matchMedia("(prefers-reduced-motion:reduce)").matches || !("IntersectionObserver" in window)) return;
  if (kok.dataset.sayfa === "tasarla") return;

  var $ = function (s, k) { return (k || document).querySelector(s); };
  var $$ = function (s, k) { return Array.prototype.slice.call((k || document).querySelectorAll(s)); };
  var genis = matchMedia("(min-width:1021px)"), fareli = matchMedia("(hover:hover) and (pointer:fine)").matches;
  var dene = function (is) { try { is(); } catch (h) { if (window.console) console.warn("hareket:", h); } };

  /* Kaydırmaya bağlı işler tek karede toplanır */
  var isler = [], bekliyor = false;
  function calistir() { bekliyor = false; isler.forEach(function (f) { f(); }); }
  function iste() { if (!bekliyor) { bekliyor = true; requestAnimationFrame(calistir); } }
  addEventListener("scroll", iste, { passive: true });
  addEventListener("resize", iste);
  addEventListener("load", iste);

  /* Başlığı kelimelere böler; ekran okuyucu bütün cümleyi okur */
  function kelimelere(el, icli) {
    if (!el || el.dataset.bolundu) return;
    var metin = el.textContent.trim().replace(/\s+/g, " ");
    el.dataset.bolundu = "1";
    var gizli = document.createElement("span"), gor = document.createElement("span");
    gizli.className = "sr-only"; gizli.textContent = metin;
    gor.setAttribute("aria-hidden", "true");
    metin.split(" ").forEach(function (k, n) {
      if (n) gor.append(" ");
      var s = document.createElement("span"); s.className = "sz"; s.style.setProperty("--n", n);
      if (icli) { var i = document.createElement("i"); i.style.setProperty("--n", n); i.textContent = k; s.append(i); } else s.textContent = k;
      gor.append(s);
    });
    el.replaceChildren(gizli, gor);
  }
  function harflere(el) {
    if (el.dataset.bolundu || el.children.length) return false;
    var metin = el.textContent.trim().replace(/\s+/g, " "), n = 0;
    el.dataset.bolundu = "1";
    var gizli = document.createElement("span"), gor = document.createElement("span");
    gizli.className = "sr-only"; gizli.textContent = metin; gor.setAttribute("aria-hidden", "true");
    metin.split(" ").forEach(function (k, i) {
      if (i) gor.append(" ");
      var kl = document.createElement("span"); kl.className = "kl";
      Array.from(k).forEach(function (h) { var s = document.createElement("span"); s.className = "hf"; s.style.setProperty("--n", n++); s.textContent = h; kl.append(s); });
      gor.append(kl);
    });
    el.replaceChildren(gizli, gor); el.classList.add("h-dalga");
    return true;
  }

  /* Görünüme girince aç */
  var goz = new IntersectionObserver(function (l) {
    l.forEach(function (g) { if (g.isIntersecting) { goz.unobserve(g.target); g.target.classList.remove("bekle"); } });
  }, { rootMargin: "99999px 0px -8% 0px", threshold: 0 });
  function gozle(el, n, sinif) {
    if (sinif !== false) el.classList.add("gir");
    if (n) el.style.setProperty("--n", n);
    var r = el.getBoundingClientRect();
    if (r.top < innerHeight && r.bottom > 0) return;       /* zaten görünen öğe gizlenmez */
    if (r.bottom <= 0) return;
    el.classList.add("bekle"); goz.observe(el);
  }

  function akanYazi(sonra) {
    var ad = $$("#dizin a").map(function (a) { return a.firstChild.textContent.trim(); });
    if (!ad.length || !sonra) return null;
    var b = document.createElement("div"), ic = document.createElement("div");
    b.className = "akan"; b.setAttribute("aria-hidden", "true");
    for (var t = 0; t < 4; t++) ad.forEach(function (x) { var s = document.createElement("span"); s.textContent = x; ic.append(s); });
    b.append(ic); sonra.after(b);
    return b;
  }

  /* Yüzdeler sıfırdan sayar */
  function sayaclar() {
    var s = new IntersectionObserver(function (l) {
      l.forEach(function (g) {
        if (!g.isIntersecting) return;
        s.unobserve(g.target);
        var el = g.target, son = +el.dataset.son, bas = performance.now();
        (function adim(z) {
          var p = Math.min(1, Math.max(0, (z - bas) / 1100)), e = 1 - Math.pow(1 - p, 4);
          el.textContent = el.dataset.sonra ? Math.round(son * e) + "%" : "%" + Math.round(son * e);
          if (p < 1) requestAnimationFrame(adim);
        })(bas);
      });
    }, { threshold: .4 });
    $$(".merdiven b").forEach(function (b) { var m = /^(%?)(\d+)%?$/.exec(b.textContent.trim()); if (m) { b.dataset.son = m[2]; if (!m[1]) b.dataset.sonra = 1; s.observe(b); } });
  }

  /* ───────────── SAHNE ───────────── */
  function sahne() {
    var giris = $(".giris"), galeri = $("#galeri"), duvar = $("#galeri .duvar");
    kelimelere($(".giris-metin h1"), true);
    akanYazi(giris);
    kok.classList.add("hareketli");
    if (giris) isler.push(function () {
      if (!genis.matches) { giris.style.removeProperty("--p"); giris.style.removeProperty("--gorunur"); return; }
      var r = giris.getBoundingClientRect(), yol = r.height - innerHeight;
      var p = yol > 0 ? Math.min(1, Math.max(0, (parseFloat(getComputedStyle(kok).getPropertyValue("--nav-h")) - r.top) / yol)) : 0;
      giris.style.setProperty("--p", p.toFixed(4));
      giris.style.setProperty("--gorunur", p > .45 ? "hidden" : "visible");
    });
    if (galeri && duvar) {
      var resimler = $$("img", duvar), yol = 0;
      var olc = function () {
        var acik = genis.matches && innerHeight > 520;
        galeri.classList.toggle("yana", acik);
        if (!acik) { duvar.style.removeProperty("--x"); galeri.style.removeProperty("--uzun"); yol = 0; return; }
        yol = Math.max(0, duvar.scrollWidth + 80 - kok.clientWidth);
        galeri.style.setProperty("--uzun", (yol + innerHeight) + "px");
      };
      olc(); addEventListener("resize", olc); addEventListener("load", olc);
      isler.push(function () {
        if (!yol) return;
        var p = Math.min(1, Math.max(0, -galeri.getBoundingClientRect().top / yol));
        duvar.style.setProperty("--x", (-p * yol).toFixed(1) + "px");
        resimler.forEach(function (im) { var k = im.parentNode.getBoundingClientRect(), o = (k.left + k.width / 2) / innerWidth; im.style.setProperty("--kay", (-14 * Math.min(1, Math.max(0, o))).toFixed(2) + "%"); });
      });
      /* klavyeyle gezinirken odaktaki pasta görünsün */
      duvar.addEventListener("focusin", function (e) {
        if (!yol || !e.target.matches(":focus-visible")) return;
        var k = e.target.getBoundingClientRect();
        if (k.left < 0 || k.right > innerWidth) scrollBy({ top: k.left - innerWidth / 3, behavior: "instant" });
        galeri.firstElementChild.scrollLeft = 0;
      });
    }
    var foto = $("#dizinFoto");
    if (foto) new MutationObserver(function () { foto.style.animation = "none"; void foto.offsetWidth; foto.style.animation = ""; }).observe(foto, { attributes: true, attributeFilter: ["src"] });
    sayaclar();
    $$("main h2, .arac img, .hakkinda img, .kat-card, .cta-band h2, .dizin-liste a, .page-grid .content > h2, .steps .step").forEach(function (el, n) {
      if (galeri && galeri.classList.contains("yana") && galeri.contains(el)) return;
      gozle(el, el.matches(".dizin-liste a,.kat-card") ? n % 4 : 0);
    });
  }

  /* ───────────── KONFETİ ───────────── */
  var RENK = ["#1D4ED8", "#FFD43B", "#E11D48", "#FFFFFF", "#7CC4FF"];
  function sekerler(giris) {
    var t = document.createElement("canvas"), c = t.getContext("2d"), G = 0, Y = 0, l = [], fare = { x: -999, y: -999 }, acik = false, cerceve = 0, son = scrollY;
    t.className = "sekerler"; t.setAttribute("aria-hidden", "true"); giris.prepend(t);
    function kur() {
      var o = Math.min(2, devicePixelRatio || 1), g = giris.clientWidth, y = giris.clientHeight;
      if (g === G && Math.abs(y - Y) < 4) return;
      G = g; Y = y; t.width = G * o; t.height = Y * o; c.setTransform(o, 0, 0, o, 0, 0);
      var adet = Math.min(110, Math.round(G * Y / 9500)), kap = giris.getBoundingClientRect(); l = [];
      /* şekerler yazının ve fotoğrafın üstüne konmaz */
      var dolu = $$(".giris-metin > *, .giris-foto", giris).map(function (e) { var r = e.getBoundingClientRect(); return [r.left - kap.left - 14, r.top - kap.top - 12, r.right - kap.left + 14, r.bottom - kap.top + 12]; });
      for (var i = 0; i < adet; i++) {
        var x, b, sayi = 0;
        do { x = Math.random() * G; b = Math.random() * Y; } while (++sayi < 30 && dolu.some(function (d) { return x > d[0] && x < d[2] && b > d[1] && b < d[3]; }));
        if (sayi >= 30) continue;
        l.push({ ex: x, ey: b, x: x, y: b - Y * (.4 + Math.random()), vx: 0, vy: 0, a: Math.random() * 6.3, va: 0, u: 9 + Math.random() * 9, r: RENK[i % RENK.length] });
      }
    }
    function ciz() {
      cerceve = 0; if (!acik) return;
      c.clearRect(0, 0, G, Y); c.lineCap = "round"; c.lineWidth = 6;
      l.forEach(function (p) {
        var dx = p.x - fare.x, dy = p.y - fare.y, m = dx * dx + dy * dy;
        if (m < 16000 && m > 1) { var k = (1 - m / 16000) * 2.6 / Math.sqrt(m); p.vx += dx * k; p.vy += dy * k; p.va += (dx > 0 ? 1 : -1) * .02; }
        p.vx += (p.ex - p.x) * .012; p.vy += (p.ey - p.y) * .012;
        p.vx *= .9; p.vy *= .9; p.va *= .95; p.x += p.vx; p.y += p.vy; p.a += p.va + .002;
        var ax = Math.cos(p.a) * p.u / 2, ay = Math.sin(p.a) * p.u / 2;
        c.strokeStyle = p.r; c.beginPath(); c.moveTo(p.x - ax, p.y - ay); c.lineTo(p.x + ax, p.y + ay); c.stroke();
      });
      cerceve = requestAnimationFrame(ciz);
    }
    kur(); new ResizeObserver(kur).observe(giris);
    new IntersectionObserver(function (g) { acik = g[0].isIntersecting; if (acik && !cerceve) cerceve = requestAnimationFrame(ciz); }).observe(giris);
    giris.addEventListener("pointermove", function (e) { var r = giris.getBoundingClientRect(); fare.x = e.clientX - r.left; fare.y = e.clientY - r.top; });
    giris.addEventListener("pointerleave", function () { fare.x = fare.y = -999; });
    addEventListener("scroll", function () { var f = Math.max(-30, Math.min(30, scrollY - son)); son = scrollY; if (acik) l.forEach(function (p) { p.vy -= f * .12 * Math.random(); p.va += f * .002; }); }, { passive: true });
  }
  function patlat(x, y) {
    var t = document.createElement("canvas"), o = Math.min(2, devicePixelRatio || 1), c = t.getContext("2d"), bas = performance.now(), l = [];
    t.className = "konfeti-tuval"; t.width = innerWidth * o; t.height = innerHeight * o; c.scale(o, o); document.body.append(t);
    for (var i = 0; i < 90; i++) { var a = Math.random() * 6.3, h = 4 + Math.random() * 11; l.push({ x: x, y: y, vx: Math.cos(a) * h, vy: Math.sin(a) * h - 6, a: a, va: (Math.random() - .5) * .4, r: RENK[i % 5] === "#FFFFFF" ? "#FF9EBB" : RENK[i % 5], u: 7 + Math.random() * 7 }); }
    (function k(z) {
      var s = z - bas; c.clearRect(0, 0, innerWidth, innerHeight);
      if (s > 1900) { t.remove(); return; }
      c.globalAlpha = Math.max(0, Math.min(1, (1900 - s) / 600));
      l.forEach(function (p) { p.vy += .35; p.vx *= .985; p.x += p.vx; p.y += p.vy; p.a += p.va; c.save(); c.translate(p.x, p.y); c.rotate(p.a); c.fillStyle = p.r; c.fillRect(-p.u / 2, -p.u / 4, p.u, p.u / 2); c.restore(); });
      requestAnimationFrame(k);
    })(bas);
  }
  function konfeti() {
    var giris = $(".giris");
    kelimelere($(".giris-metin h1"), false);
    if (giris) {
      dene(function () { sekerler(giris); });
      giris.insertAdjacentHTML("afterend", '<svg class="damla" aria-hidden="true" viewBox="0 0 1200 86" preserveAspectRatio="none"><path fill="currentColor" d="M0 0h1200v22c-22 0-26 40-52 40s-26-30-50-30-28 46-56 46-26-52-54-52-24 24-50 24-28-14-52-14-26 48-56 48-28-44-54-44-26 18-50 18-26-30-54-30-26 54-56 54-26-46-52-46-28 26-54 26-24-20-50-20-28 42-56 42-26-52-52-52-28 32-54 32-26-22-52-22-26 34-54 34-26-40-50-40-22 16-42 16z"/></svg>');
      akanYazi($(".damla"));
    }
    kok.classList.add("hareketli");
    sayaclar();
    $$(".duvar a, .dizin-liste a, main h2, .kat-card, .steps .step, .hakkinda img, .arac img, .cta-band h2").forEach(function (el, n) { gozle(el, el.matches(".duvar a,.dizin-liste a,.kat-card") ? n % 5 : 0); });
    document.addEventListener("click", function (e) { if (e.isTrusted && e.target.closest("[data-open-promo],.btn-wa,.yazi-satir button,#promoCopy,.wiz-opt,.wiz-chip")) patlat(e.clientX || innerWidth / 2, e.clientY || innerHeight / 2); });
  }

  /* ───────────── AKIŞ ───────────── */
  function akis() {
    var foto = $(".giris-foto"), cubuk = document.createElement("div");
    kelimelere($(".giris-metin h1"), true);
    cubuk.className = "ilerleme"; cubuk.setAttribute("aria-hidden", "true"); document.body.append(cubuk);
    isler.push(function () { var y = kok.scrollHeight - innerHeight; cubuk.style.setProperty("--ilerle", y > 0 ? (scrollY / y).toFixed(4) : 0); });
    if (foto && !foto.dataset.video) dene(function () {
      var kaynak = $$("#galeri .duvar img").map(function (i) { return i.src.replace(/w_\d+/, "w_360"); });
      kaynak.unshift(foto.querySelector("img").src.replace(/w_\d+/, "w_360,c_fill,ar_4:5"));
      if (kaynak.length < 6) return;
      var s = document.createElement("div"); s.className = "sutunlar"; s.setAttribute("aria-hidden", "true");
      for (var k = 0; k < 3; k++) {
        var d = document.createElement("div"), l = kaynak.filter(function (_, i) { return i % 3 === k; });
        l = l.concat(l);
        l.forEach(function (u) { var i = new Image(); i.alt = ""; i.decoding = "async"; i.width = 360; i.height = 450; i.src = u; d.append(i); });
        s.append(d);
      }
      foto.append(s);
    });
    kok.classList.add("hareketli");
    var yigin = ["#galeri", "#kutlama", "#sadakat"].map(function (s) { return $(s); }).filter(Boolean);
    var olc = function () { yigin.forEach(function (b) { b.style.setProperty("--yuk", b.offsetHeight + "px"); }); };
    yigin.forEach(function (b) { b.classList.add("yigin"); });
    if (yigin.length) { olc(); var ro = new ResizeObserver(olc); yigin.forEach(function (b) { ro.observe(b); }); }
    /* yapışkan bölümün gerçek yerine git: ölçmek için bir anlığına çözülür */
    var coz = function (is) { yigin.forEach(function (b) { b.style.position = "relative"; b.style.top = "0"; }); is(); yigin.forEach(function (b) { b.style.position = b.style.top = ""; }); };
    document.addEventListener("click", function (e) {
      var a = e.target.closest('a[href*="#"]'); if (!a || a.pathname !== location.pathname || !a.hash) return;
      var h = document.getElementById(a.hash.slice(1)); if (!h || yigin.indexOf(h) < 0) return;
      e.preventDefault(); coz(function () { h.scrollIntoView({ behavior: "instant" }); }); history.pushState(null, "", a.hash);
    });
    document.addEventListener("focusin", function (e) {
      if (!e.target.matches(":focus-visible") || !e.target.closest(".yigin")) return;
      coz(function () { e.target.scrollIntoView({ block: "center", behavior: "instant" }); });
    });
    $$("main h2").forEach(function (h) { if (harflere(h)) gozle(h, 0, false); });
    sayaclar();
    $$(".duvar a, .arac img, .hakkinda img, .kat-card, .steps .step").forEach(function (el, n) { gozle(el, el.matches(".duvar a,.kat-card") ? n % 4 : 0); });
    if (!fareli) return;
    $$(".duvar a").forEach(function (a) {
      a.addEventListener("pointermove", function (e) { var r = a.getBoundingClientRect(); a.style.setProperty("--ey", (((e.clientX - r.left) / r.width - .5) * 16).toFixed(1) + "deg"); a.style.setProperty("--ex", ((.5 - (e.clientY - r.top) / r.height) * 16).toFixed(1) + "deg"); });
      a.addEventListener("pointerleave", function () { a.style.setProperty("--ex", "0deg"); a.style.setProperty("--ey", "0deg"); });
    });
    $$(".btn, .yazi-satir button").forEach(function (b) {
      b.addEventListener("pointermove", function (e) { var r = b.getBoundingClientRect(); b.style.translate = ((e.clientX - r.left - r.width / 2) * .16).toFixed(1) + "px " + ((e.clientY - r.top - r.height / 2) * .26).toFixed(1) + "px"; });
      b.addEventListener("pointerleave", function () { b.style.translate = ""; });
    });
  }

  dene({ sahne: sahne, konfeti: konfeti, akis: akis }[sablon] || function () {});
  iste();
})();
