/* Pastacihanı — girişteki 3D pasta sahnesi.
   Pastalar parça parça kurulur: katlar düşer, kaplama akar, krema sıkılır, süsler yağar.
   Her kare yalnızca zamana bağlı hesaplanır; böylece durdurma, atlama ve deneme kolaydır.
   Dokununca pasta zıplar, sürükleyince döner, forma yazılan yazı kalp pastanın üstünde görünür. */
(function () {
  "use strict";
  var KOK = "/assets/js/three.min.js";
  var TAU = Math.PI * 2;
  var kutu = document.querySelector(".giris-foto[data-pasta]");
  if (!kutu) return;

  /* ───────── yardımcılar ───────── */
  function sinir(x, a, b) { return x < a ? a : x > b ? b : x; }
  function ara(t, bas, sure) { return sinir((t - bas) / sure, 0, 1); }
  function yumusak(k) { return 1 - Math.pow(1 - k, 3); }
  function zipla(k) { var a = k - 1; return 1 + 2.9 * a * a * a + 1.9 * a * a; }        /* hedefi biraz aşar, geri döner */
  function rastgele(s) { return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
  /* düşüp iki kez seken cisim: yükseklik (0 = yerde) ve ezilme */
  function dusme(k, yuk) {
    var a;
    if (k <= 0) return [yuk, 1];
    if (k < 0.5) { a = k / 0.5; return [yuk * (1 - a * a), 1 + 0.14 * a]; }
    if (k < 0.8) { a = (k - 0.5) / 0.3; return [yuk * 0.075 * 4 * a * (1 - a), 1 - 0.26 * Math.pow(1 - a, 3)]; }
    a = (k - 0.8) / 0.2; return [yuk * 0.014 * 4 * a * (1 - a), 1];
  }

  function kur() {
    var T = window.THREE;
    var dar = innerWidth < 768;
    var tuval = document.createElement("canvas");
    tuval.className = "pasta-tuval"; tuval.setAttribute("aria-hidden", "true");
    var cizici;
    try { cizici = new T.WebGLRenderer({ canvas: tuval, antialias: true, alpha: true, powerPreference: "high-performance" }); }
    catch (e) { return null; }
    cizici.outputEncoding = T.sRGBEncoding;
    cizici.setClearColor(0, 0);
    cizici.shadowMap.enabled = true;
    cizici.shadowMap.type = T.PCFSoftShadowMap;
    var oran = Math.min(devicePixelRatio || 1, dar ? 1.75 : 2);
    cizici.setPixelRatio(oran);

    var sahne = new T.Scene();
    var kamera = new T.PerspectiveCamera(24, 1, 0.5, 60);
    function R(h) { return new T.Color(h).convertSRGBToLinear(); }

    /* stüdyo yansıması */
    (function () {
      var c = document.createElement("canvas"); c.width = 256; c.height = 128;
      var x = c.getContext("2d"), g = x.createLinearGradient(0, 0, 0, 128);
      g.addColorStop(0, "#d3c9ce"); g.addColorStop(0.45, "#ded3d8"); g.addColorStop(0.56, "#b9a3ab"); g.addColorStop(1, "#7c6570");
      x.fillStyle = g; x.fillRect(0, 0, 256, 128);
      x.fillStyle = "#fff"; x.fillRect(28, 16, 46, 34); x.fillRect(150, 22, 26, 40);
      var d = new T.CanvasTexture(c); d.mapping = T.EquirectangularReflectionMapping; d.encoding = T.sRGBEncoding;
      var p = new T.PMREMGenerator(cizici);
      sahne.environment = p.fromEquirectangular(d).texture; d.dispose(); p.dispose();
    })();
    sahne.add(new T.HemisphereLight(0xffffff, 0xd9a9b6, 0.12));
    var ana = new T.DirectionalLight(0xfff4e8, 0.78);
    ana.position.set(-3.6, 7.2, 4.6); ana.castShadow = true;
    ana.shadow.mapSize.set(dar ? 1024 : 2048, dar ? 1024 : 2048);
    ana.shadow.camera.left = ana.shadow.camera.bottom = -3.4; ana.shadow.camera.right = ana.shadow.camera.top = 3.4;
    ana.shadow.camera.near = 2; ana.shadow.camera.far = 16; ana.shadow.radius = 6; ana.shadow.bias = -0.0006; ana.shadow.normalBias = 0.02;
    sahne.add(ana);
    var arka = new T.DirectionalLight(0xffffff, 0.22); arka.position.set(4, 3, -4); sahne.add(arka);

    var zeminY = -0.62;
    var golge = new T.Mesh(new T.PlaneGeometry(40, 40), new T.ShadowMaterial({ color: 0x5a0a26, opacity: 0.17 }));
    golge.rotation.x = -Math.PI / 2; golge.position.y = zeminY; golge.receiveShadow = true; sahne.add(golge);

    /* ───────── malzeme ───────── */
    function parlak(renk, puruz, ek) {
      if (ek) { delete ek.clearcoat; delete ek.clearcoatRoughness; } var o = { color: R(renk), roughness: puruz == null ? 0.42 : puruz, metalness: 0, envMapIntensity: 0.5 };
      for (var k in ek || {}) o[k] = ek[k];
      return new T.MeshStandardMaterial(o); /* tek tür malzeme: geçişte yeni gölgelendirici derlenmez */
    }
    var mRenkli = parlak("#ffffff", 0.3, { vertexColors: true });
    var mAltin = new T.MeshStandardMaterial({ color: R("#E2A93B"), metalness: 0.9, roughness: 0.26, envMapIntensity: 1.25 });
    var mInci = parlak("#FFF9F6", 0.18, { envMapIntensity: 0.62 });
    var mAlev = new T.MeshBasicMaterial({ color: R("#FFB21E") });

    /* ───────── dış hatlar (yukarıdan görünüş) ───────── */
    function hat(ham, N) {
      /* eşit aralıklı noktalar + dışa bakan normal */
      var n = ham.length, u = [0], i, a, b;
      for (i = 0; i < n; i++) { a = ham[i]; b = ham[(i + 1) % n]; u.push(u[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
      var L = u[n], p = [], j = 0;
      for (i = 0; i < N; i++) {
        var h = L * i / N; while (u[j + 1] < h) j++;
        var f = (h - u[j]) / (u[j + 1] - u[j] || 1); a = ham[j % n]; b = ham[(j + 1) % n];
        p.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
      }
      var alan = 0;
      for (i = 0; i < N; i++) { a = p[i]; b = p[(i + 1) % N]; alan += a[0] * b[1] - b[0] * a[1]; }
      if (alan < 0) p.reverse();
      var q = p.map(function (s, i) {
        var o = p[(i - 1 + N) % N], e = p[(i + 1) % N], tx = e[0] - o[0], tz = e[1] - o[1], l = Math.hypot(tx, tz) || 1;
        return { x: s[0], z: s[1], nx: tz / l, nz: -tx / l };
      });
      return {
        p: q, L: L,
        nokta: function (k) {
          var f = ((k % 1) + 1) % 1 * N, i = Math.floor(f), t = f - i, a = q[i % N], b = q[(i + 1) % N];
          var nx = a.nx + (b.nx - a.nx) * t, nz = a.nz + (b.nz - a.nz) * t, l = Math.hypot(nx, nz) || 1;
          return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, nx: nx / l, nz: nz / l };
        }
      };
    }
    function daire(r) { var h = [], i; for (i = 0; i < 96; i++) h.push([Math.cos(i / 96 * TAU) * r, Math.sin(i / 96 * TAU) * r]); return hat(h, 96); }
    function kalp(r) {
      var h = [], i, tur, t;
      for (i = 0; i < 140; i++) {
        t = i / 140 * TAU;
        h.push([Math.pow(Math.sin(t), 3) * r * 1.06, -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t) + 1.6) / 15.2 * r]);
      }
      h = hat(h, 140).p.map(function (s) { return [s.x, s.z]; });
      for (tur = 0; tur < 12; tur++) h = h.map(function (s, i) { var a = h[(i + 139) % 140], b = h[(i + 1) % 140]; return [(a[0] + b[0] + 2 * s[0]) / 4, (a[1] + b[1] + 2 * s[1]) / 4]; });
      return hat(h, 144);
    }

    /* ───────── geometriler ───────── */
    function orgu(satir, sutun, nokta, kapali, renk) {
      /* satir x sutun ızgara; kapali: sütunlar halka olur */
      var g = new T.BufferGeometry(), P = [], C = [], I = [], i, j, w = kapali ? sutun : sutun + 1;
      for (i = 0; i <= satir; i++) for (j = 0; j < w; j++) {
        var s = nokta(i / satir, j / sutun, i, j); P.push(s[0], s[1], s[2]);
        if (renk) { var c = renk(i / satir, j / sutun, s); C.push(c.r, c.g, c.b); }
      }
      for (i = 0; i < satir; i++) for (j = 0; j < sutun; j++) {
        var a = i * w + j, b = i * w + (j + 1) % w; if (!kapali) b = a + 1;
        I.push(a, a + w, b, b, a + w, b + w);
      }
      g.setAttribute("position", new T.Float32BufferAttribute(P, 3));
      if (renk) g.setAttribute("color", new T.Float32BufferAttribute(C, 3));
      g.setIndex(I); g.computeVertexNormals();
      return g;
    }
    function birlestir(liste) {
      /* [geometri, renk?, matris?] -> tek geometri, köşe renkli */
      var P = [], N = [], C = [], I = [], taban = 0;
      liste.forEach(function (o) {
        var g = o[0].clone(); if (o[2]) g.applyMatrix4(o[2]);
        var p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color, r = o[1] ? R(o[1]) : null, i;
        for (i = 0; i < p.count; i++) {
          P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i));
          if (r) C.push(r.r, r.g, r.b); else C.push(c.getX(i), c.getY(i), c.getZ(i));
        }
        if (g.index) for (i = 0; i < g.index.count; i++) I.push(g.index.getX(i) + taban); else for (i = 0; i < p.count; i++) I.push(i + taban);
        taban += p.count; g.dispose();
      });
      var s = new T.BufferGeometry();
      s.setAttribute("position", new T.Float32BufferAttribute(P, 3)); s.setAttribute("normal", new T.Float32BufferAttribute(N, 3)); s.setAttribute("color", new T.Float32BufferAttribute(C, 3));
      s.setIndex(I); return s;
    }
    function M(x, y, z, s, rx, ry, rz) {
      return new T.Matrix4().compose(new T.Vector3(x || 0, y || 0, z || 0), new T.Quaternion().setFromEuler(new T.Euler(rx || 0, ry || 0, rz || 0)), new T.Vector3(1, 1, 1).multiplyScalar(s || 1));
    }
    /* pasta gövdesi: yuvarlatılmış kenarlı kat */
    function govde(h, yuk, kose, puruz) {
      var pr = [[kose * 0.3, 0], [0, kose * 0.3]], i, r = rastgele(7);
      for (i = 0; i <= 3; i++) pr.push([0, kose * 0.3 + (yuk - kose * 1.3) * (i + 1) / 4]);
      for (i = 1; i <= 7; i++) { var a = i / 7 * Math.PI / 2; pr.push([kose * (1 - Math.cos(a)), yuk - kose + kose * Math.sin(a)]); }
      pr.push([-1, yuk], [-2, yuk]);
      var n = h.p.length, sat = pr.length - 1;
      return orgu(sat, n, function (_, __, i, j) {
        var s = h.p[j], q = pr[i], k = q[0], d = puruz ? (r() - 0.5) * puruz : 0;
        if (k === -1) return [(s.x - s.nx * kose) * 0.7, q[1], (s.z - s.nz * kose) * 0.7];
        if (k === -2) return [0, q[1], 0];
        return [s.x - s.nx * (k + d), q[1] + (i > 1 ? d : 0), s.z - s.nz * (k + d)];
      }, true);
    }
    /* akan çikolata/glaze: üst yüzey + kenardan uzayan damlalar. y=0 pastanın üstü */
    function akma(h, kose, tohum, uzun) {
      var n = 240, r = rastgele(tohum), dam = [], u = 0, i;
      while (u < 0.985) { var g = 0.026 + r() * 0.02; dam.push([u + g / 2, g * 0.56, uzun * (0.35 + r() * 0.65)]); u += g * 1.12; }
      var boy = [];
      for (i = 0; i < n; i++) {
        var k = i / n, b = uzun * 0.2;
        dam.forEach(function (d) { var f = Math.abs(((k - d[0] + 1.5) % 1) - 0.5) / d[1]; if (f < 1.5) b = Math.max(b, uzun * 0.2 + (d[2]) * Math.pow(Math.max(0, 1 - Math.pow(f / 1.25, 2.6)), 0.7)); });
        boy.push(b);
      }
      var kal = 0.035, pr = 7;
      return orgu(17, n, function (_, __, i, j) {
        var s = h.nokta(1 - j / n), L = boy[(n - j) % n], d, y, a;
        if (i === 0) return [0, kal * 0.8, 0];
        if (i === 1) return [(s.x - s.nx * kose) * 0.72, kal * 0.8, (s.z - s.nz * kose) * 0.72];
        if (i <= 1 + pr) { a = (i - 2) / (pr - 1) * Math.PI / 2; d = -kose + (kose + kal) * Math.sin(a); y = -kose + (kose + kal * 0.8) * Math.cos(a); }
        else if (i <= 12) { a = (i - 8) / 4; d = kal + 0.012 * a; y = -kose - (L - kose) * a * 0.86; if (L < kose) y = -kose; }
        else { a = (i - 12) / 5 * Math.PI / 2 * 1.2; d = (kal + 0.012) * Math.cos(a) - 0.004; y = -kose - (Math.max(L, kose) - kose) * (0.86 + 0.14 * Math.sin(Math.min(a, Math.PI / 2))); }
        return [s.x + s.nx * d, y, s.z + s.nz * d];
      }, true);
    }
    /* krema sıkması: yıldız uçlu, burularak yükselen */
    function sikma(r, h, kat, dis) {
      return orgu(dar ? 26 : 34, dar ? 30 : 40, function (v, u) {
        var a = u * TAU, z = Math.pow(1 - v, 0.66) * (v < 0.08 ? 0.82 + v * 2.25 : 1), g = Math.min(1, v / 0.14);
        var s = r * z * (1 + 0.13 * g * Math.sin(TAU * kat * v + a) + 0.1 * Math.cos(dis * (a + v * 3.4)));
        return [Math.cos(a) * s, h * v + 0.03 * h * g * Math.sin(TAU * kat * v + a) * (1 - v), Math.sin(a) * s];
      }, true);
    }
    /* deniz kabuğu: kenar bordürü, +x yönünde uzanır */
    function kabuk(r, boy) {
      return orgu(12, 22, function (v, u) {
        var a = -u * TAU, z = Math.pow(Math.sin(Math.PI * Math.pow(v, 0.62)), 0.75) * (1 - v * 0.35), s = r * z * (1 + 0.13 * Math.cos(7 * a + v * 2));
        return [(v - 0.42) * boy, Math.max(-r * 0.35, Math.cos(a) * s) + r * 0.3, Math.sin(a) * s];
      }, true);
    }
    var kure = new T.SphereGeometry(1, 20, 14);
    function kiraz() {
      var yol = new T.CatmullRomCurve3([new T.Vector3(0, 0.1, 0), new T.Vector3(0.015, 0.2, 0), new T.Vector3(0.07, 0.31, 0.01)]);
      return birlestir([[kure, "#C40A26", new T.Matrix4().compose(new T.Vector3(0, 0.1, 0), new T.Quaternion(), new T.Vector3(0.108, 0.1, 0.108))], [new T.TubeGeometry(yol, 8, 0.0085, 6), "#5E7A2B"]]);
    }
    function cilek() {
      var kir = R("#E3122D"), kizar = R("#FF4B45"), tohum = R("#FFD27A"), g = orgu(22, 26, function (v, u) {
        var a = -u * TAU, s = 0.135 * Math.pow(Math.sin(Math.PI * Math.pow(v, 0.72)), 0.62) * (1 - 0.28 * (1 - v));
        return [Math.cos(a) * s, 0.27 * (1 - v), Math.sin(a) * s];
      }, true, function (v, u) { return (Math.round(v * 22) % 3 === 1 && (Math.round(u * 26) + (Math.round(v * 22) % 2) * 2) % 4 === 0) ? tohum : v < 0.14 ? kizar : kir; });
      g.scale(1, -1, 1); g.translate(0, 0.27, 0); var ix = g.index.array, i, t; for (i = 0; i < ix.length; i += 3) { t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } g.computeVertexNormals();
      return g;
    }
    /* krema gülü: içe doğru kıvrılan rozet */
    function gul(dis, ic) {
      var rd = R(dis), ri = R(ic), tur = 3.4;
      return orgu(40, 44, function (v, u) {
        var a = u * TAU, f = (v * tur + u) % 1, kab = Math.sin(Math.PI * f), s = 0.165 * Math.pow(1 - v, 0.8) * (v < 0.05 ? 0.86 + v * 2.8 : 1) * (1 + 0.1 * kab);
        return [Math.cos(a) * s, 0.13 * Math.sin(Math.min(1, v * 1.15) * Math.PI / 2) + 0.03 * kab * Math.min(1, v / 0.1), Math.sin(a) * s];
      }, true, function (v, u) { var f = (v * tur + u) % 1; return ri.clone().lerp(rd, 0.25 + 0.75 * Math.sin(Math.PI * f)); });
    }
    function yaprak() {
      return orgu(6, 6, function (v, u) { var w = (u - 0.5) * 0.13 * Math.sin(Math.PI * Math.pow(v, 0.7)); return [w, 0.02 + 0.05 * Math.sin(v * 2.6) - Math.abs(u - 0.5) * -0.03, v * 0.24]; }, false);
    }
    function mum(a, b) {
      var ra = R(a), rb = R(b);
      return birlestir([[orgu(28, 14, function (v, u) { var q = u * TAU, s = v > 0.97 ? 0.024 : 0.032; return [Math.cos(q) * s, v * 0.5, Math.sin(q) * s]; }, true, function (v, u) { return ((v * 4.2 + u) % 1) < 0.5 ? ra : rb; })],
        [new T.CylinderGeometry(0.006, 0.006, 0.05, 5), "#3A2016", M(0, 0.52, 0)]]);
    }
    function alev() { return orgu(12, 12, function (v, u) { var a = u * TAU, s = 0.036 * Math.sin(Math.PI * Math.pow(v, 0.55)); return [Math.cos(a) * s, v * 0.13, Math.sin(a) * s]; }, true); }
    function seker() { return orgu(8, 7, function (v, u) { var a = u * TAU, y = (v - 0.5) * 0.085, s = 0.0135 * Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(v - 0.5) * 2, 6))); return [Math.cos(a) * s, y, Math.sin(a) * s]; }, true); }

    var geoSikma = sikma(0.155, 0.3, 2.6, 6), geoKabuk = kabuk(0.085, 0.24), geoKiraz = kiraz(), geoCilek = cilek(), geoSeker = seker(), geoAlev = alev(), geoKonfeti = new T.PlaneGeometry(0.075, 0.05);

    /* ───────── sahne parçaları ───────── */
    var dolly = new T.Group(); sahne.add(dolly);              /* sürükleyince döner */
    (function ayak() {
      var pr = [[0.001, -0.075], [1.3, -0.075], [1.42, -0.05], [1.45, -0.005], [1.43, 0.02], [1.38, 0.012], [1.32, 0], [0.001, 0]].map(function (a) { return new T.Vector2(a[0], a[1]); });
      var al = [[0.001, zeminY], [0.66, zeminY], [0.68, zeminY + 0.03], [0.5, zeminY + 0.09], [0.2, zeminY + 0.17], [0.13, zeminY + 0.27], [0.16, zeminY + 0.38], [0.3, -0.08], [0.32, -0.07]].map(function (a) { return new T.Vector2(a[0], a[1]); });
      var m = parlak("#EFE4E8", 0.2, { envMapIntensity: 0.5 });
      var a = new T.Mesh(new T.LatheGeometry(pr, 96), m), b = new T.Mesh(new T.LatheGeometry(new T.SplineCurve(al.slice(1)).getPoints(40), 64), m);
      a.castShadow = b.castShadow = a.receiveShadow = b.receiveShadow = true; dolly.add(a, b);
      /* tabağın kenarındaki inci sırası */
      var n = 72, inci = new T.InstancedMesh(kure, mInci, n); for (var i = 0; i < n; i++) inci.setMatrixAt(i, M(Math.cos(i / n * TAU) * 1.44, 0, Math.sin(i / n * TAU) * 1.44, 0.036));
      inci.castShadow = true; dolly.add(inci);
    })();
    var masa = new T.Group(); dolly.add(masa);                /* pasta burada; ezilip esner */

    /* konfeti */
    var KN = dar ? 60 : 110, konfeti = new T.InstancedMesh(geoKonfeti, new T.MeshBasicMaterial({ side: T.DoubleSide }), KN), kz = [], patlamalar = [];
    (function () {
      var r = rastgele(91), renk = ["#E8112D", "#FFFFFF", "#FFC629", "#FF7FA5", "#3DAA7D", "#4C7DF0"];
      for (var i = 0; i < KN; i++) { var a = r() * TAU, h = 0.5 + r() * 1.7; kz.push({ vx: Math.cos(a) * h, vz: Math.sin(a) * h, vy: 2.8 + r() * 2.9, d: r() * 9, e: 4 + r() * 9, s: 0.7 + r() * 0.8 }); konfeti.setColorAt(i, R(renk[i % 6])); }
      konfeti.frustumCulled = false; konfeti.visible = false; sahne.add(konfeti);
    })();
    var tmpM = new T.Matrix4(), tmpQ = new T.Quaternion(), tmpE = new T.Euler(), tmpV = new T.Vector3(), tmpS = new T.Vector3(), YOK = new T.Matrix4().makeScale(0, 0, 0);
    function konfetiCiz(yas, y0) {
      if (yas < 0 || yas > 2) { konfeti.visible = false; return; }
      konfeti.visible = true;
      for (var i = 0; i < KN; i++) {
        var k = kz[i], y = y0 + k.vy * yas - 3.6 * yas * yas, s = k.s * (yas < 0.1 ? yas / 0.1 : sinir((2 - yas) / 0.4, 0, 1));
        if (y < zeminY + 0.02) { y = zeminY + 0.02; s *= sinir(1.8 - yas, 0, 1); }
        tmpE.set(k.d + yas * k.e, k.d * 2, yas * k.e * 0.7); tmpQ.setFromEuler(tmpE);
        konfeti.setMatrixAt(i, tmpM.compose(tmpV.set(k.vx * yas * 0.95, y, k.vz * yas * 0.95), tmpQ, tmpS.set(s, s, s)));
      }
      konfeti.instanceMatrix.needsUpdate = true;
    }

    /* ───────── pasta kurucu ───────── */
    function Pasta(o) {
      this.o = o; this.g = new T.Group(); this.par = []; this.vur = []; this.g.visible = false; this.tepe = 1; masa.add(this.g);
    }
    Pasta.prototype = {
      ag: function (geo, mal, golgeli) { var m = new T.Mesh(geo, mal); m.castShadow = golgeli !== false; m.receiveShadow = true; this.g.add(m); return m; },
      ekle: function (bas, sure, f) { this.par.push({ b: bas, s: sure, f: f, son: -1 }); },
      vurus: function (t, g) { this.vur.push([t, g]); },
      /* düşen kat */
      kat: function (geo, mal, y, bas, guc) {
        var m = this.ag(geo, mal), v = this;
        this.ekle(bas, 0.5, function (k) { var d = dusme(k, 3.4); m.visible = k > 0; m.position.y = y + d[0]; m.scale.set(1 + (1 - d[1]) * 0.35, d[1], 1 + (1 - d[1]) * 0.35); });
        this.vurus(bas + 0.25, guc || 1); return m;
      },
      /* üstten aşağı akan kaplama ya da damla (y: üst kenar) */
      ak: function (geo, mal, y, bas, sure, altPivot) {
        var m = this.ag(geo, mal);
        this.ekle(bas, sure, function (k) { m.visible = k > 0; var e = yumusak(k); m.scale.y = Math.max(0.02, e); m.position.y = altPivot ? y * (1 - e) : y; });
        return m;
      },
      /* tek tek beliren süs dizisi. yer: {x,y,z,ry,s,b} */
      dizi: function (geo, mal, yer, tur, sure, renkler) {
        var n = yer.length, m = new T.InstancedMesh(geo, mal, n), son = 0, i; m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; this.g.add(m);
        if (renkler) for (i = 0; i < n; i++) m.setColorAt(i, R(renkler[i % renkler.length]));
        yer.forEach(function (p) { son = Math.max(son, p.b); });
        var bas = yer.reduce(function (a, p) { return Math.min(a, p.b); }, 99);
        this.ekle(bas, son + sure - bas, function (_, t) {
          for (var i = 0; i < n; i++) {
            var p = yer[i], k = ara(t, p.b, sure), s = p.s || 1, y = p.y, sy = s;
            if (k <= 0) { m.setMatrixAt(i, YOK); continue; }
            if (tur === "dus") { var d = dusme(k, 2.6); y += d[0]; sy = s * d[1]; s = s * (1 + (1 - d[1]) * 0.4) * Math.min(1, k * 6); sy *= Math.min(1, k * 6); }
            else { var z = zipla(k); s *= z; sy *= z * (1 + 0.35 * Math.sin(k * Math.PI)); }
            tmpE.set(p.rx || 0, p.ry || 0, p.rz || 0, "YXZ"); if (tur === "dus" && k < 0.5) tmpE.z += (0.5 - k) * 5 * (i % 2 ? 1 : -1);
            tmpQ.setFromEuler(tmpE); m.setMatrixAt(i, tmpM.compose(tmpV.set(p.x, y, p.z), tmpQ, tmpS.set(s, sy, s)));
          }
          m.instanceMatrix.needsUpdate = true;
        });
        return m;
      },
      ciz: function (t) {
        for (var i = 0; i < this.par.length; i++) {
          var p = this.par[i], k = ara(t, p.b, p.s);
          if (k === p.son && (k === 0 || k === 1)) continue;
          p.f(k, t); p.son = k;
        }
      },
      esneme: function (t) {
        var e = 0; for (var i = 0; i < this.vur.length; i++) { var d = t - this.vur[i][0]; if (d > 0 && d < 1.1) e += this.vur[i][1] * Math.exp(-d * 7) * Math.sin(d * 30); } return e;
      }
    };
    /* bir hat boyunca eşit aralıklı yerler */
    function cevre(h, n, dis, y, bas, adim, ek) {
      var L = []; for (var i = 0; i < n; i++) { var p = h.nokta((i + 0.5) / n + 0.25), o = { x: p.x + p.nx * dis, y: y, z: p.z + p.nz * dis, ry: Math.atan2(p.nx, p.nz), b: bas + i * adim, nx: p.nx, nz: p.nz }; if (ek) ek(o, i); L.push(o); } return L;
    }
    function sarkit(h, n, inci, dis, y, sark, bas, adim) {
      var L = [], i, j; for (i = 0; i < n; i++) for (j = 0; j < inci; j++) { var f = j / inci, p = h.nokta((i + f) / n), q = 4 * f * (1 - f); L.push({ x: p.x + p.nx * (dis + 0.02 * q), y: y - sark * q, z: p.z + p.nz * (dis + 0.02 * q), s: j ? 0.024 : 0.036, b: bas + (i * inci + j) * adim }); } return L;
    }
    /* çıplak hâl: pandispanya + krema katları; dönen değer = yükseklik */
    function pandispanya(P, h, n, kh, kr, renk, krema, bas) {
      var ic = { p: h.p.map(function (s) { return { x: s.x - s.nx * 0.045, z: s.z - s.nz * 0.045, nx: s.nx, nz: s.nz }; }), nokta: h.nokta }, y = 0, i;
      var gk = govde(ic, kh, 0.03, 0.016), gr = govde(ic, kr, 0.02, 0), mk = parlak(renk, 0.95, { envMapIntensity: 0.3, clearcoat: 0 }), mr = parlak(krema, 0.5);
      for (i = 0; i < n; i++) {
        P.kat(gk, mk, y, bas + i * 0.2, 0.75); y += kh;
        if (i < n - 1) { (function (y, b) { var m = P.ag(gr, mr); P.ekle(b, 0.16, function (k) { m.visible = k > 0; var z = zipla(k); m.position.y = y; m.scale.set(0.55 + 0.45 * z, Math.max(0.05, z), 0.55 + 0.45 * z); }); })(y, bas + i * 0.2 + 0.25); y += kr; }
      }
      return y;
    }
    /* üste serpilen şekerler */
    function serpme(P, h, n, y, bas, renk, tohum, ic) {
      var r = rastgele(tohum), L = []; for (var i = 0; i < n; i++) { var p = h.nokta(r()), k = Math.sqrt(r()) * (ic || 0.86); L.push({ x: p.x * k, y: y + 0.014, z: p.z * k, rx: Math.PI / 2, ry: r() * TAU, b: bas + r() * 0.55, s: 1 }); }
      return P.dizi(geoSeker, parlak("#ffffff", 0.35), L, "dus", 0.55, renk);
    }

    /* ───────── pastanın üstündeki yazı ───────── */
    var yaziTuval = document.createElement("canvas"); yaziTuval.width = 1024; yaziTuval.height = 760;
    var yaziDoku = new T.CanvasTexture(yaziTuval); yaziDoku.encoding = T.sRGBEncoding; yaziDoku.anisotropy = 8;
    var YAZI0 = (window.pcT || String)("İyi ki doğdun!"), yaziMetin = YAZI0;
    function yaziCiz(metin) {
      var x = yaziTuval.getContext("2d"), W = 1024, H = 760, kel = metin.replace(/\s+/g, " ").trim().split(" "), en = null, n;
      var font = function (b) { return "700 " + b + "px Caveat, 'Segoe Script', cursive"; };
      x.clearRect(0, 0, W, H); x.textAlign = "center"; x.textBaseline = "middle"; x.lineJoin = x.lineCap = "round";
      x.font = font(100);
      while (kel.length > 14) { var c = []; for (n = 0; n < kel.length; n += 2) c.push(kel.slice(n, n + 2).join(" ")); kel = c; }
      if (!kel[0]) return;
      var gen = kel.map(function (k) { return x.measureText(k).width; }), bos = x.measureText(" ").width, OY = H * 0.52;
      /* kalp aşağı doğru daralır: her satırın sığabileceği genişlik yüksekliğine bağlı */
      function izin(y) { var v = y / H; return 950 * (v < 0.42 ? 1 : Math.max(0.3, 1 - (v - 0.42) * 1.02)); }
      function dene(uclar) {
        var g = [], b = 0, m = uclar.length, i;
        for (i = 0; i < m; i++) { var w = 0; for (var q = b; q < uclar[i]; q++) w += gen[q] + (q > b ? bos : 0); g.push(w); b = uclar[i]; }
        var boy = Math.min(300, (H - 190) / (m * 0.84 + 0.1));
        for (var tur = 0; tur < 60; tur++) {
          var ar = boy * 0.84, y0 = OY - ar * (m - 1) / 2, sig = true;
          for (i = 0; i < m && sig; i++) if (g[i] * boy / 100 > izin(y0 + i * ar + boy * 0.2)) sig = false;
          if (sig) break; boy *= 0.96;
        }
        /* harf büyüklüğü kadar satırların dengesi de önemli */
        var enb = Math.max.apply(0, g), puan = boy * (1 - 0.32 * (enb - Math.min.apply(0, g)) / enb) * (1 - 0.03 * m);
        if (!en || puan > en.puan) { b = 0; en = { puan: puan, boy: boy, s: uclar.map(function (u) { var r = kel.slice(b, u).join(" "); b = u; return r; }) }; }
      }
      (function sec(bas, uclar) { if (uclar.length < 5) dene(uclar.concat(kel.length)); if (uclar.length < 4) for (var q = bas + 1; q < kel.length; q++) sec(q, uclar.concat(q)); })(0, []);
      x.font = font(en.boy); var ar = en.boy * 0.84, y0 = OY - ar * (en.s.length - 1) / 2;
      en.s.forEach(function (s, i) { x.strokeStyle = x.fillStyle = "#fff"; x.lineWidth = en.boy * 0.05; x.strokeText(s, W / 2, y0 + i * ar); x.fillText(s, W / 2, y0 + i * ar); });
      yaziDoku.needsUpdate = true;
    }
    function yaziKur(P, y, en, renk, golgeRenk, bas) {
      var boy = en * 760 / 1024, g = new T.PlaneGeometry(1, boy), N = 6, L = [], i; g.rotateX(-Math.PI / 2); g.translate(0.5, 0, 0);
      var acik = R(renk), koyu = R(golgeRenk);
      for (i = 0; i < N; i++) { var m = new T.Mesh(g, new T.MeshBasicMaterial({ map: yaziDoku, transparent: true, alphaTest: 0.35, color: koyu.clone().lerp(acik, i / (N - 1)) })); m.position.set(-en / 2, y + 0.004 + i * 0.0075, -0.09); P.g.add(m); L.push(m); }
      P.ekle(bas, 0.6, function (k) { L.forEach(function (m) { m.visible = k > 0; m.scale.x = Math.max(0.001, en * k); }); yaziDoku.repeat.x = Math.max(0.001, k); });
    }

    /* ───────── dört pasta ───────── */
    var pastalar = [
      { ad: "Yazılı kalp pasta", renk: "#D9102F", zemin: "#FFC2D2", isik: "#FFD9E3", egim: 0.86, bakY: 0.32, en: 3.0, boy: 2.7, salla: 0.2, yazi: true, kur: function (P) {
        var h = kalp(1.16), Y = pandispanya(P, h, 2, 0.27, 0.08, "#C9384A", "#FFF6F0", 0.05), y = Y + 0.05;
        P.ak(govde(h, y, 0.075), parlak("#D9102F", 0.34), y, 0.62, 0.3, true); P.vurus(0.86, 0.5);
        P.dizi(geoKabuk, parlak("#FFF4EE", 0.45), cevre(h, 34, 0.02, 0.0, 0.84, 0.012, function (o) { o.s = 1.05; }), "pop", 0.26);
        P.dizi(kure, mInci, sarkit(h, 14, 9, 0.02, y - 0.1, 0.17, 1.0, 0.0034), "pop", 0.16);
        P.dizi(geoKabuk, parlak("#FFF4EE", 0.45), cevre(h, 32, -0.09, y - 0.005, 1.12, 0.014, function (o) { o.s = 1.12; }), "pop", 0.26);
        yaziKur(P, y, 1.68, "#FFFFFF", "#E8B7BE", 1.55);
        P.dizi(geoKiraz, mRenkli, [0.06, 0.44, 0.56, 0.67, 0.83, 0.94].map(function (u, i) { var p = h.nokta(u + 0.25); return { x: p.x - p.nx * 0.1, y: y + 0.06, z: p.z - p.nz * 0.1, ry: i * 1.9, s: 1.05, b: 1.62 + i * 0.05 }; }), "dus", 0.55);
        P.tepe = y; P.bitis = 2.5;
      } },
      { ad: "Çilekli doğum günü pastası", renk: "#FF8FB0", zemin: "#B5E0CB", isik: "#D0EDDF", egim: 0.36, bakY: 0.62, en: 3.0, boy: 2.9, salla: 0, kur: function (P) {
        var h = daire(1.02), Y = pandispanya(P, h, 3, 0.25, 0.07, "#F3C98B", "#FFF6F0", 0.05), y = Y + 0.05;
        P.ak(govde(h, y, 0.08), parlak("#FF9DBA", 0.4), y, 0.82, 0.28, true); P.vurus(1.05, 0.5);
        P.ak(akma(h, 0.08, 12, 0.5), parlak("#FFFFFF", 0.22), y, 1.05, 0.42);
        P.dizi(geoSikma, parlak("#FFF6F0", 0.42), cevre(h, 26, 0.0, 0, 1.02, 0.013, function (o) { o.s = 0.62; }), "pop", 0.26);
        serpme(P, h, dar ? 60 : 110, y + 0.03, 1.3, ["#E8112D", "#FFC629", "#3DAA7D", "#4C7DF0", "#FF7FA5"], 5, 0.7);
        P.dizi(geoSikma, parlak("#FF7FA5", 0.4), cevre(h, 10, -0.21, y + 0.025, 1.34, 0.04, function (o) { o.s = 1.05; }), "pop", 0.3);
        P.dizi(geoCilek, mRenkli, cevre(h, 10, -0.21, y + 0.23, 1.66, 0.045, function (o, i) { o.ry = i; o.rz = 0.12; o.s = 0.98; }), "dus", 0.5);
        var ml = [], al = []; for (var i = 0; i < 5; i++) { var a = i / 5 * TAU + 0.3, q = { x: Math.cos(a) * 0.36, z: Math.sin(a) * 0.36, y: y + 0.02, b: 2.0 + i * 0.05, s: 1.1 }; ml.push(q); al.push({ x: q.x, z: q.z, y: q.y + 0.59, b: 2.42 + i * 0.05, s: 1.1 }); }
        P.dizi(mum("#4C7DF0", "#FFFFFF"), mRenkli, ml, "dus", 0.42); P.alev = P.dizi(geoAlev, mAlev, al, "pop", 0.25); P.alevYer = al;
        P.tepe = y + 0.5; P.bitis = 2.85;
      } },
      { ad: "Çikolatalı pasta", renk: "#6B3420", zemin: "#FFDC7C", isik: "#FFE9AC", egim: 0.4, bakY: 0.56, en: 3.0, boy: 2.7, salla: 0, kur: function (P) {
        var h = daire(1.04), Y = pandispanya(P, h, 3, 0.24, 0.07, "#6A3521", "#F6D9B8", 0.05), y = Y + 0.05;
        P.ak(govde(h, y, 0.08), parlak("#7A3B22", 0.42), y, 0.82, 0.28, true); P.vurus(1.05, 0.5);
        P.ak(akma(h, 0.08, 33, 0.56), parlak("#FFE9CF", 0.2), y, 1.05, 0.42);
        P.dizi(geoKabuk, parlak("#FFE9CF", 0.42), cevre(h, 28, 0.02, 0, 1.02, 0.012, function (o) { o.s = 1.1; }), "pop", 0.26);
        P.dizi(kure, mAltin, (function () { var r = rastgele(8), L = [], i; for (i = 0; i < 44; i++) { var a = r() * TAU, k = Math.sqrt(r()) * 0.58; L.push({ x: Math.cos(a) * k, z: Math.sin(a) * k, y: y + 0.045, s: 0.017 + r() * 0.014, b: 1.4 + r() * 0.5 }); } return L; })(), "dus", 0.5);
        P.dizi(geoSikma, parlak("#5A2917", 0.36), cevre(h, 9, -0.2, y + 0.025, 1.36, 0.045, function (o) { o.s = 1.12; }), "pop", 0.3);
        P.dizi(geoKiraz, mRenkli, cevre(h, 9, -0.2, y + 0.23, 1.72, 0.05, function (o, i) { o.ry = i * 2.1; o.s = 1.15; }), "dus", 0.55);
        P.tepe = y + 0.3; P.bitis = 2.6;
      } },
      { ad: "Katlı düğün pastası", renk: "#FFFFFF", zemin: "#BFD6F8", isik: "#D8E6FC", egim: 0.2, bakY: 1.02, en: 3.2, boy: 3.75, salla: 0, kur: function (P) {
        var kat = [[1.04, 0.62], [0.74, 0.56], [0.45, 0.5]], y = 0, mK = parlak("#FFFBF8", 0.4, { envMapIntensity: 0.62 }), mB = parlak("#FFFFFF", 0.42), gg = [], yy = [];
        kat.forEach(function (k, i) {
          var h = daire(k[0]), b = 0.05 + i * 0.27; P.kat(govde(h, k[1], 0.06), mK, y, b, 1);
          P.dizi(kure, mInci, cevre(h, [54, 40, 26][i], 0.012, y + 0.03, b + 0.62, 0.006, function (o) { o.s = 0.036; }), "pop", 0.18);
          P.dizi(kure, mInci, sarkit(h, [10, 8, 5][i], 10, 0.012, y + k[1] - 0.1, 0.17, b + 0.8, 0.0035), "pop", 0.16);
          y += k[1];
        });
        /* güller: katların omuzlarından aşağı kıvrılan dizi */
        var o = [[1.6, 2, 0.24, 0], [1.2, 2, 0.27, 0.0], [2.05, 2, 0.25, 0.1], [0.95, 1, 0.57, 0], [0.55, 1, 0.6, 0], [1.3, 1, 0.58, 0], [0.2, 0, 0.9, 0], [-0.15, 0, 0.88, 0], [0.5, 0, 0.9, 0], [3.7, 1, 0.58, 0], [4.05, 1, 0.6, 0], [4.4, 0, 0.9, 0], [4.75, 0, 0.88, 0], [5.05, 0, 0.9, 0]], ust = [0.62, 1.18, 1.68];
        o.forEach(function (q, i) { var a = q[0], s = 0.98 + (i * 37 % 10) / 28; gg.push({ x: Math.cos(a) * q[2], z: Math.sin(a) * q[2], y: ust[q[1]] - 0.005, ry: i, rx: 0, s: s, b: 1.45 + i * 0.045 }); yy.push({ x: Math.cos(a + 0.14) * (q[2] + 0.06), z: Math.sin(a + 0.14) * (q[2] + 0.06), y: ust[q[1]], ry: Math.PI / 2 - a - 0.5, s: 1, b: 1.62 + i * 0.045 }); });
        var mG = parlak("#ffffff", 0.45, { vertexColors: true });
        P.dizi(gul("#FFA3BD", "#E0406F"), mG, gg, "pop", 0.32); P.dizi(yaprak(), parlak("#4E9B63", 0.5, { side: T.DoubleSide }), yy, "pop", 0.24);
        /* altın kalp */
        var s = new T.Shape(), i; for (i = 0; i <= 60; i++) { var t = i / 60 * TAU, px = Math.pow(Math.sin(t), 3) * 0.2, py = (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 80; if (i) s.lineTo(px, py); else s.moveTo(px, py); }
        var kg = new T.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.018, bevelSize: 0.018, bevelSegments: 4 }); kg.translate(0, 0.5, -0.015);
        var km = P.ag(kg, mAltin), cub = P.ag(new T.CylinderGeometry(0.01, 0.01, 0.4, 8), mAltin); cub.position.y = 0.16; km.add(cub);
        P.ekle(2.1, 0.5, function (k) { var d = dusme(k, 2); km.visible = k > 0; km.position.set(-0.08, y + d[0], -0.05); km.rotation.y = 0; }); P.vurus(2.35, 0.6);
        P.tepe = y + 0.5; P.bitis = 2.75;
      } }
    ].map(function (o) { var P = new Pasta(o); return P; });

    /* ───────── zaman akışı ───────── */
    var aktif = 0, t = 0, once = -1, onceT = 0, tut = 0, aci = 0, aciHiz = 0, patla = -9, ziplaT = -9, zaman = 0, durdu = false, acik = false, sabit = false;
    var CIKIS = 0.42, BEKLE = 3.1;
    function hazir(i) { var P = pastalar[i]; if (!P.hazir) { P.hazir = true; P.o.kur(P); P.ciz(0); } return P; }
    /* sıradaki pasta, gösterilen pasta dururken parça parça hazırlanır; geçişte takılma olmaz */
    var on = 0;
    function onHazirla() {
      var S = pastalar[(aktif + 1) % pastalar.length], bas = pastalar[aktif].bitis + 1.1;
      if (S.isindi || suruk || t < bas) return;
      if (!S.hazir) { hazir((aktif + 1) % pastalar.length); on = t; return; }
      if (t < on + 0.25) return;
      var v = S.g.visible; S.g.visible = true; S.g.scale.setScalar(0.0001); S.g.position.y = -40; cizici.compile(sahne, kamera); cizici.render(sahne, kamera); S.g.visible = v; S.g.scale.set(1, 1, 1); S.g.position.y = 0; S.isindi = true;
    }
    function renkVer() {
      var o = pastalar[aktif].o; var k = document.documentElement.style; k.setProperty("--zemin", o.zemin); k.setProperty("--isik", o.isik);
      kutu.dispatchEvent(new CustomEvent("pasta", { detail: aktif }));
    }
    var kam = { egim: pastalar[0].o.egim, bakY: pastalar[0].o.bakY, en: pastalar[0].o.en, boy: pastalar[0].o.boy };
    function gec(i) {
      if (i === aktif && t < pastalar[i].bitis) return;
      once = aktif; onceT = 0; aktif = (i + pastalar.length) % pastalar.length; t = once === aktif ? -0.3 : -0.12; tut = 0; hazir(aktif); renkVer(); if (once === aktif) { once = -1; t = 0; }
      aciHiz *= 0.2; if (pastalar[aktif].o.yazi) aci = Math.atan2(Math.sin(aci), Math.cos(aci));
    }
    function boyutla() {
      var W = kutu.clientWidth, H = kutu.clientHeight; if (!W || !H) return;
      cizici.setPixelRatio(oran); cizici.setSize(W, H, false); boyutla.W = W; boyutla.H = H;
      var s = getComputedStyle(kutu), oku = function (a, v) { var x = parseFloat(s.getPropertyValue(a)); return isNaN(x) ? v : x; };
      boyutla.sol = oku("--pasta-sol", 0); boyutla.ust = oku("--pasta-ust", 0.02); boyutla.alt = oku("--pasta-alt", 0.06);
    }
    function kamerala(dt) {
      var o = pastalar[aktif].o, f = dt ? 1 - Math.exp(-dt * 5.5) : 1;
      kam.egim += (o.egim - kam.egim) * f; kam.bakY += (o.bakY - kam.bakY) * f; kam.en += (o.en - kam.en) * f; kam.boy += (o.boy - kam.boy) * f;
      var W = boyutla.W, H = boyutla.H, gw = W * (1 - boyutla.sol), gh = H * (1 - boyutla.ust - boyutla.alt), tg = 2 * Math.tan(kamera.fov * Math.PI / 360);
      var d = Math.max(kam.boy * H / gh, (kam.en + 0.15) * H / gw) / tg + 0.6;
      kamera.aspect = W / H;
      var dx = W * boyutla.sol / 2 * (document.dir === "rtl" ? -1 : 1), dy = H * (boyutla.ust - boyutla.alt) / 2;
      kamera.setViewOffset(W, H, -dx, -dy, W, H);
      kamera.position.set(0, kam.bakY + Math.sin(kam.egim) * d, Math.cos(kam.egim) * d); kamera.lookAt(0, kam.bakY, 0); kamera.updateProjectionMatrix();
    }
    function ciz(dt) {
      zaman += dt;
      var P = hazir(aktif), o = P.o;
      t += dt;
      /* çıkan pasta: çöker, sonra yukarı fırlar */
      if (once >= 0) {
        onceT += dt; var E = pastalar[once], k = onceT / CIKIS;
        if (k >= 1) { E.g.visible = false; E.g.position.y = 0; E.g.scale.set(1, 1, 1); once = -1; }
        else if (k < 0.3) { var a = Math.sin(k / 0.3 * Math.PI / 2); E.g.scale.set(1 + 0.1 * a, 1 - 0.22 * a, 1 + 0.1 * a); }
        else { var b = (k - 0.3) / 0.7; E.g.scale.set(0.94 - 0.2 * b, 1.1 + 0.25 * b, 0.94 - 0.2 * b); E.g.position.y = b * b * 6.5; }
      }
      P.g.visible = true; P.ciz(t);
      if (t > P.bitis - 0.35 && patla < zaman - 90 && !P.kutlandi) { patla = zaman; P.kutlandi = true; }
      if (t < 0.1) { P.kutlandi = false; if (patla < zaman - 2) patla = -999; }
      if (P.alev && t > 2.4) { for (var i = 0; i < P.alevYer.length; i++) { var q = P.alevYer[i], kk = zipla(ara(t, q.b, 0.25)) * 1.1, w = 1 + 0.14 * Math.sin(zaman * 17 + i * 2.1) + 0.08 * Math.sin(zaman * 31 + i); if (kk > 0) P.alev.setMatrixAt(i, tmpM.compose(tmpV.set(q.x, q.y, q.z), tmpQ.setFromEuler(tmpE.set(0.1 * Math.sin(zaman * 9 + i), 0, 0.1 * Math.cos(zaman * 11 + i))), tmpS.set(kk / Math.sqrt(w), kk * w, kk / Math.sqrt(w)))); } P.alev.instanceMatrix.needsUpdate = true; }
      konfetiCiz(zaman - patla, P.tepe * 0.8);
      /* esneme ve dokununca zıplama */
      var e = P.esneme(t) * 0.05, zt = zaman - ziplaT, yy = 0;
      if (zt < 1) { if (zt < 0.1) e -= 0.9 * zt; else if (zt < 0.5) { var c = (zt - 0.1) / 0.4; yy = 0.5 * 4 * c * (1 - c); e += 0.05 * Math.sin(c * Math.PI); } else e -= 0.13 * Math.exp(-(zt - 0.5) * 8) * Math.cos((zt - 0.5) * 28); }
      masa.scale.set(1 - e * 0.55, 1 + e, 1 - e * 0.55); masa.position.y = yy;
      /* dönüş */
      if (!suruk) { aci += aciHiz * dt; aciHiz *= Math.exp(-dt * 2.4); if (o.salla) { aci += (0 - aci) * (1 - Math.exp(-dt * 1.6)) * (Math.abs(aciHiz) < 0.3 ? 1 : 0); } else aci += dt * 0.42; }
      dolly.rotation.y = aci + (o.salla ? Math.sin(zaman * 0.9) * o.salla : 0);
      kamerala(dt);
      if (dt && once < 0) onHazirla();
      cizici.render(sahne, kamera);
      if (t > P.bitis + BEKLE && !suruk) { if (tut > 0) tut -= dt; else if (!sabit) gec(aktif + 1); }
    }

    /* ───────── döngü ve hız ayarı ───────── */
    var onceki = 0, kare = 0, topla = 0, dusuk = 0, istek = 0;
    function dongu(simdi) {
      istek = 0; if (durdu || !acik) return;
      var ms = onceki ? simdi - onceki : 16; onceki = simdi;
      if (ms < 250) {
        kare++; topla += ms;
        if (kare === 45) { var ort = topla / kare; kare = topla = 0;
          if (ort > 26 && dusuk < 3) { dusuk++; if (dusuk === 1) oran = Math.min(oran, 1.25); else if (dusuk === 2) oran = 1; else { ana.shadow.mapSize.set(512, 512); if (ana.shadow.map) { ana.shadow.map.dispose(); ana.shadow.map = null; } } boyutla(); } }
      }
      ciz(Math.min(ms, 50) / 1000);
      istek = requestAnimationFrame(dongu);
    }
    function basla() { if (!istek && acik && !durdu) { onceki = 0; istek = requestAnimationFrame(dongu); } }

    /* ───────── dokunma ───────── */
    var suruk = null, oy = 0;
    tuval.addEventListener("pointerdown", function (e) { suruk = { x: e.clientX, a: aci, son: e.clientX, z: e.timeStamp, yol: 0 }; tuval.setPointerCapture(e.pointerId); });
    tuval.addEventListener("pointermove", function (e) {
      if (!suruk) return; var dx = e.clientX - suruk.son, dz = Math.max(1, e.timeStamp - suruk.z); suruk.yol += Math.abs(dx); suruk.son = e.clientX; suruk.z = e.timeStamp;
      aci += dx * 0.0095; aciHiz = 0.6 * aciHiz + 0.4 * dx * 0.0095 / dz * 1000; if (durdu) { ciz(0); }
    });
    function birak() { if (!suruk) return; if (suruk.yol < 6) dokun(); suruk = null; aciHiz = sinir(aciHiz, -9, 9); }
    tuval.addEventListener("pointerup", birak); tuval.addEventListener("pointercancel", function () { suruk = null; });
    function dokun() { if (durdu) return; ziplaT = zaman; patla = zaman; }

    boyutla(); kutu.appendChild(tuval); yaziCiz(yaziMetin); hazir(0); renkVer();
    if (document.fonts && document.fonts.load) document.fonts.load("700 80px Caveat", "İığşçö" + YAZI0).then(function () { yaziCiz(yaziMetin); });
    if ("ResizeObserver" in window) new ResizeObserver(function () { boyutla(); if (durdu || !acik) ciz(0); }).observe(kutu); else addEventListener("resize", boyutla);

    return {
      adlar: pastalar.map(function (P) { return { ad: P.o.ad, renk: P.o.renk }; }),
      git: function (i) { gec(i); tut = 6; if (durdu) { t = pastalar[aktif].bitis + 0.5; once = -1; pastalar.forEach(function (P, j) { P.g.visible = j === aktif; }); kam.egim = pastalar[aktif].o.egim; kamerala(0); ciz(0); } },
      durdur: function (d) { durdu = d; if (d) { if (t < pastalar[aktif].bitis) t = pastalar[aktif].bitis; patla = -999; ciz(0); } else basla(); },
      gorunur: function (g) { acik = g; if (g) basla(); },
      yaz: function (m) {
        m = m.trim(); yaziMetin = m || YAZI0; yaziCiz(yaziMetin); sabit = !!m;
        if (aktif !== 0) this.git(0); else if (t > 1.6 && !durdu) { pastalar[0].vur.push([t, 0.5]); if (pastalar[0].vur.length > 14) pastalar[0].vur.splice(3, 1); }
        if (durdu) ciz(0);
      },
      /* deneme ve kapak resmi için: istenen anı çizer */
      kare: function (i, an) { durdu = true; if (once >= 0) { once = -1; } pastalar.forEach(function (P, j) { P.g.visible = false; P.g.position.y = 0; P.g.scale.set(1, 1, 1); }); aktif = i; hazir(i); renkVer(); t = an; zaman = an + 100; patla = an > pastalar[i].bitis - 0.35 ? 100 + pastalar[i].bitis - 0.35 : -999; pastalar[i].kutlandi = true; aci = pastalar[i].o.salla ? 0 : an * 0.42; var o = pastalar[i].o; kam = { egim: o.egim, bakY: o.bakY, en: o.en, boy: o.boy }; ciz(0); },
      cizici: cizici
    };
  }

  /* ───────── yükleme, düğmeler, form ───────── */
  function dugmeler(s) {
    var T = window.pcT || function (s, v) { return s.replace(/\{(\w+)\}/g, function (_, k) { return v[k]; }); };
    var d = document.createElement("div"); d.className = "pasta-dugme";
    s.adlar.forEach(function (a, i) {
      var b = document.createElement("button"); b.type = "button"; b.className = "pasta-sec"; b.style.setProperty("--r", a.renk); b.setAttribute("aria-label", T("{ad} göster", { ad: a.ad })); b.title = T(a.ad, {});
      b.addEventListener("click", function () { s.git(i); }); d.appendChild(b);
    });
    var p = document.createElement("button"), dur = false; p.type = "button"; p.className = "pasta-dur";
    function ciz() { p.setAttribute("aria-label", T(dur ? "Animasyonu oynat" : "Animasyonu durdur", {})); p.innerHTML = dur ? '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4v16l13-8z"/></svg>' : '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg>'; }
    p.addEventListener("click", function () { dur = !dur; s.durdur(dur); ciz(); }); ciz(); d.appendChild(p);
    kutu.appendChild(d);
    var isaret = function (i) { d.querySelectorAll(".pasta-sec").forEach(function (b, j) { b.setAttribute("aria-pressed", j === i ? "true" : "false"); }); };
    kutu.addEventListener("pasta", function (e) { isaret(e.detail); }); isaret(0);
  }
  function calistir() {
    var s = kur(); if (!s) return;
    kutu.classList.add("hazir"); dugmeler(s); window.pastaGiris = s;
    var g = document.getElementById("yaziInput"); if (g) { g.addEventListener("input", function () { s.yaz(g.value); }); if (g.value.trim()) s.yaz(g.value); }
    if ("IntersectionObserver" in window) new IntersectionObserver(function (e) { s.gorunur(e[e.length - 1].isIntersecting && !document.hidden); }, { threshold: 0.05 }).observe(kutu); else s.gorunur(true);
    document.addEventListener("visibilitychange", function () { var r = kutu.getBoundingClientRect(); s.gorunur(!document.hidden && r.bottom > 0 && r.top < innerHeight); });
  }
  var az = matchMedia("(prefers-reduced-motion:reduce)").matches, bag = navigator.connection || {};
  if (az || bag.saveData) return;                                    /* kapak resmi görünür kalır */
  if (window.THREE) { calistir(); return; }
  var hazirda = document.querySelector('script[src="' + KOK + '"]');
  if (hazirda) { hazirda.addEventListener("load", calistir); return; }
  var b = document.createElement("script"); b.src = KOK; b.async = true; b.onload = calistir; document.head.appendChild(b);
})();
