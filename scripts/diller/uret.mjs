// İngilizce, Arapça ve Rusça sayfaları Türkçe sayfalardan üretir.
//   node scripts/diller/uret.mjs
// Türkçe bir metin değişirse: scripts/diller/{en,ar,ru}.json içindeki karşılığını da güncelleyip yeniden çalıştırın.
// Ayrıca: Türkçe sayfaların dil menüsü ve hreflang satırları, dil-*.js, sağdan sola CSS'ler ve sitemap.xml.
import fs from 'node:fs';
import rtlcss from 'rtlcss';
import { SITE, DILLER, SAYFALAR, YALNIZ_TR, birimler, metalar, coz, sade, duz, ldGez, LD_ALAN, HARF, varlik } from './ortak.mjs';
import { WA, betikYaz } from './betik.mjs';

const oku = (f) => fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
const yaz = (f, t) => { if (!fs.existsSync(f) || oku(f) !== t) fs.writeFileSync(f, t); };
const KOD = Object.keys(DILLER);
const eksik = new Set();
// Türkiye'deki tabelalarla aynı kalsın diye çevrilmeyen adlar (mahalle, köy) ve marka
const KALIR = /^(Pastacihanı|Pastacihani|Pastacihanı Butik Pasta|PASTACIHANIM|Topper|WhatsApp|Instagram|İstanbul)$|^[A-ZÇĞİÖŞÜ][a-zçğıöşü]+(( |-)[A-ZÇĞİÖŞÜ][a-zçğıöşü]+)*( \([A-ZÇĞİÖŞÜa-zçğıöşü ]+\))?(, Silivri)?$/;

const trYol = (s) => (s === 'index' ? '/' : '/' + s);
const yol = (d, s) => `/${d}/${SAYFALAR[s]}`;

// ───────── dil menüsü ve hreflang ─────────
const DIL_AD = { tr: 'Dil', en: 'Language', ar: 'اللغة', ru: 'Язык' };
const OK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
function menu(d, s) {
  const hedef = SAYFALAR[s] === undefined ? 'silivri' : s === '404' ? 'index' : s;
  const satir = [['tr', 'Türkçe', trYol(s === '404' ? 'index' : s)], ...KOD.map((k) => [k, DILLER[k].ad, yol(k, hedef)])];
  return `<details class="dil"><summary aria-label="${DIL_AD[d]}: ${d === 'tr' ? 'Türkçe' : DILLER[d].ad}"><span>${d.toUpperCase()}</span>${OK}</summary><div class="dil-liste">` +
    satir.map(([k, ad, h]) => `<a href="${h}" lang="${k}" hreflang="${k}"${k === d ? ' aria-current="true"' : ''}>${ad}</a>`).join('') + '</div></details>';
}
function hreflang(s) {
  return [`<link rel="alternate" hreflang="tr" href="${SITE}${trYol(s)}">`, ...KOD.map((k) => `<link rel="alternate" hreflang="${k}" href="${SITE}${yol(k, s)}">`), `<link rel="alternate" hreflang="x-default" href="${SITE}${trYol(s)}">`].join('\n');
}

// Türkçe sayfaya dil menüsünü ve hreflang satırlarını yerleştirir (tekrar çalıştırılabilir)
function turkceSayfa(s) {
  const f = s + '.html', ham = fs.readFileSync(f, 'utf8'), cr = ham.includes('\r\n');
  let t = ham.replace(/\r\n/g, '\n').replace(/<details class="dil">[\s\S]*?<\/details>/g, '');
  const once = t;
  t = /class="atl-header-nav"/.test(t) ? t.replace(/(<nav class="atl-header-nav"[^>]*>)/, (m) => m + menu('tr', s)) : t.replace(/<div class="nav-cta">/, (m) => m + menu('tr', s));
  if (t === once) throw new Error(f + ': dil menüsü için yer bulunamadı');
  if (SAYFALAR[s] !== undefined && s !== '404') {
    t = t.replace(/(?:<link rel="alternate" hreflang="[^>]*>\n?)+/, hreflang(s) + '\n');
    if (!t.includes('hreflang="ru"')) throw new Error(f + ': hreflang yok');
  }
  const son = cr ? t.replace(/\n/g, '\r\n') : t;
  if (son !== ham) fs.writeFileSync(f, son);
  return t;
}

// ───────── bağlantılar ─────────
function baglanti(h, d) {
  if (/^https:\/\/wa\.me\/\d+\?text=/.test(h)) {
    const [k, m] = h.split('?text='); const tr = varlik(decodeURIComponent(m));
    const bul = Object.keys(WA[d]).find((k) => k.trim() === tr.trim());
    let c = bul && WA[d][bul], kod = '';
    if (!c) { const q = tr.match(/^Merhaba, (.+) kodlu pastanın benzerini sipariş etmek istiyorum\.$/); if (q) { kod = q[1]; c = WA[d]['Merhaba, {kod} kodlu pastanın benzerini sipariş etmek istiyorum.'].replace('{kod}', kod); } }
    if (!c) { eksik.add('WA ' + tr); return h; }
    return `${k}?text=${encodeURIComponent(c + '\n\n(Türkçe)\n' + tr)}`;
  }
  const m = h.match(/^(https:\/\/pastacihani\.com)?\/([\w-]*)([?#].*)?$/);
  if (!m) return h;
  const s = m[2] === '' ? 'index' : m[2];
  if (YALNIZ_TR.includes(s)) return (m[1] || '') + yol(d, 'silivri');
  return SAYFALAR[s] === undefined ? h : (m[1] || '') + yol(d, s) + (m[3] || '');
}

// Arapçada telefon numarasının rakam grupları ters dizilmesin (yalnızca görünen metin)
const telefon = (t, d) => (d === 'ar' ? t.replace(/\+90 554 810 63 01/g, '\u2066$&\u2069') : t);

function cevirici(d) {
  const S = JSON.parse(oku(`scripts/diller/${d}.json`));
  const D = new Map(Object.entries(S)), P = new Map();
  for (const [k, v] of D) { P.set(duz(k), duz(v)); }
  return (m, sadeMetin) => {
    const c = D.get(m) ?? (sadeMetin ? P.get(duz(m)) : undefined);
    if (c !== undefined) return c;
    if (!KALIR.test(m)) eksik.add(`${d}: ${m}`);
    return m.replace(/, Silivri$/, d === 'ar' ? '، سيليفري' : d === 'ru' ? ', Силиври' : ', Silivri');
  };
}

function cevir(kaynak, s, d) {
  const t = cevirici(d), k = coz(kaynak), html = k.querySelector('html');
  k.querySelectorAll('.dil').forEach((e) => e.remove());
  html.setAttribute('lang', d); html.setAttribute('dir', DILLER[d].yon);
  const B = k.querySelector('title'); B.textContent = ''; B.set_content(t(sade(B.rawText || kaynak.match(/<title>([\s\S]*?)<\/title>/)[1])));
  for (const { e, metin } of metalar(k)) e.setAttribute('content', varlik(t(metin)));
  const adres = SITE + yol(d, s);
  k.querySelector('link[rel="canonical"]')?.setAttribute('href', adres);
  k.querySelector('meta[property="og:url"]')?.setAttribute('content', adres);
  k.querySelector('meta[property="og:locale"]')?.setAttribute('content', DILLER[d].og);

  const L = [...birimler(k.querySelector('body'))];
  for (const b of L) if (b.tur === 'oz') b.e.setAttribute(b.ad, varlik(telefon(t(b.metin), d)));
  for (const a of k.querySelectorAll('a[href]')) a.setAttribute('href', baglanti(a.getAttribute('href'), d));
  if (d === 'ar') for (const e of k.querySelectorAll('[style]')) e.setAttribute('style', rtlcss.process(`a{${e.getAttribute('style')}}`).replace(/^a\s*\{|\}$/g, ''));
  for (const b of L) {
    if (b.tur === 'metin') { const [bas, son] = [b.e.rawText.match(/^\s*/)[0], b.e.rawText.match(/\s*$/)[0]]; b.e.rawText = bas + telefon(t(b.metin), d) + son; }
    if (b.tur !== 'ic') continue;
    const e = b.etiketler, ac = (n) => `<${n.rawTagName}${n.rawAttrs ? ' ' + n.rawAttrs : ''}>`;
    const ic = telefon(t(b.metin), d).replace(/<(\/?)(\d+)(\/?)>/g, (_, kapa, no, tek) => { const n = e[no - 1]; return tek ? n.outerHTML : kapa ? `</${n.rawTagName}>` : ac(n); });
    b.e.set_content(ic);
  }
  // Bilgi kutusu (JSON-LD)
  for (const j of k.querySelectorAll('script[type="application/ld+json"]')) {
    const tekSatir = !j.rawText.trim().includes('\n');
    const v = ldGez(JSON.parse(j.rawText), (x, a) => {
      if (a === 'inLanguage') return d;
      if (LD_ALAN.has(a) && HARF.test(x)) return t(sade(x), true);
      if (x.startsWith(SITE + '/') || x === SITE) { if (/#(bakery|website|logo)$/.test(x) || x === SITE + '/') return x; return baglanti(x, d); }
      return x;
    });
    for (const n of v['@graph'] || []) if (/WebPage|CollectionPage|FAQPage|WebApplication/.test(String(n['@type']))) { if (n.url === SITE + '/') n.url = adres; n.inLanguage = d; }
    j.set_content(tekSatir ? JSON.stringify(v) : '\n' + JSON.stringify(v, null, 1) + '\n');
  }
  let c = k.toString().replace(/>%(\d+)</g, '>$1%<').replace(/>([^<]*)0554 810 63 01/g, (_, o) => '>' + o + telefon('+90 554 810 63 01', d));
  if (s !== '404') c = c.replace(/(?:<link rel="alternate" hreflang="[^>]*>\n?)+/, hreflang(s) + '\n');
  // Dil menüsü ve betik çevirileri
  c = /class="atl-header-nav"/.test(c) ? c.replace(/(<nav class="atl-header-nav"[^>]*>)/, (m) => m + menu(d, s)) : c.replace(/<div class="nav-cta">/, (m) => m + menu(d, s));
  const once = ['index', 'galeri', 'tasarla'].includes(s) ? '' : ' defer';
  c = c.replace('</head>', () => `<script${once} src="/assets/js/dil-${d}.js"></script>\n</head>`);
  if (d === 'ar') {
    c = c.replace(/<style([^>]*)>([\s\S]*?)<\/style>/g, (_, o, i) => `<style${o}>${rtlcss.process(i)}</style>`)
      .replaceAll('/assets/css/site.css', '/assets/css/rtl/site.css').replaceAll('"/seo.css"', '"/assets/css/rtl/seo.css"');
  }
  return c;
}

// ───────── çalıştır ─────────
for (const s of YALNIZ_TR) turkceSayfa(s);
for (const s of Object.keys(SAYFALAR)) {
  const kaynak = turkceSayfa(s);
  for (const d of KOD) { fs.mkdirSync(d, { recursive: true }); yaz(`${d}/${SAYFALAR[s] || 'index'}.html`, cevir(kaynak, s, d)); }
}
for (const d of KOD) yaz(`assets/js/dil-${d}.js`, betikYaz(d, yol(d, 'galeri')));
fs.mkdirSync('assets/css/rtl', { recursive: true });
for (const f of fs.readdirSync('assets/css').filter((f) => /^(site|sablon-.*)\.css$/.test(f))) yaz('assets/css/rtl/' + f, rtlcss.process(oku('assets/css/' + f)));
yaz('assets/css/rtl/seo.css', rtlcss.process(oku('seo.css')));

// Site haritası: her adres kendi dil karşılıklarıyla
const eski = oku('sitemap.xml'), tarih = process.argv[2] || eski.match(/<lastmod>(.*?)<\/lastmod>/)[1];
const cok = Object.keys(SAYFALAR).filter((s) => s !== '404');
const alt = (s) => [['tr', trYol(s)], ...KOD.map((k) => [k, yol(k, s)]), ['x-default', trYol(s)]].map(([k, h]) => `    <xhtml:link rel="alternate" hreflang="${k}" href="${SITE}${h}"/>\n`).join('');
const url = (h, s) => `  <url>\n    <loc>${SITE}${h}</loc>\n    <lastmod>${tarih}</lastmod>\n${s ? alt(s) : ''}${s === 'index' ? `    <image:image><image:loc>${SITE}/og-pastacihani.jpg</image:loc></image:image>\n` : ''}  </url>\n`;
yaz('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n` +
  cok.map((s) => url(trYol(s), s)).join('') + YALNIZ_TR.map((s) => url('/' + s)).join('') + KOD.flatMap((k) => cok.map((s) => url(yol(k, s), s))).join('') + '</urlset>\n');

if (eksik.size) { console.log(`Çevirisi olmayan ${eksik.size} metin:\n` + [...eksik].join('\n')); process.exitCode = 1; } else console.log(`Tamam: ${KOD.length} dil, ${Object.keys(SAYFALAR).length} sayfa.`);
