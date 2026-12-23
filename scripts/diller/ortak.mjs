// Çok dilli sayfalar için ortak tanımlar ve metin ayırma.
import { parse } from 'node-html-parser';

export const SITE = 'https://pastacihani.com';
export const DILLER = {
  en: { ad: 'English', yon: 'ltr', og: 'en_US' },
  ar: { ad: 'العربية', yon: 'rtl', og: 'ar_AR' },
  ru: { ad: 'Русский', yon: 'ltr', og: 'ru_RU' }
};
// Türkçe sayfa -> diğer dillerdeki adres (dil ön ekinden sonrası)
export const SAYFALAR = {
  'index': '',
  'galeri': 'gallery',
  'tasarla': 'design-your-cake',
  'dogum-gunu-pastasi-silivri': 'birthday-cakes',
  'nisan-soz-pastasi-silivri': 'engagement-cakes',
  'dugun-pastasi-silivri': 'wedding-cakes',
  'baby-shower-pastasi-silivri': 'baby-shower-cakes',
  'yildonumu-pastasi-silivri': 'anniversary-cakes',
  'kurumsal-pasta-silivri': 'corporate-cakes',
  'pasta-fiyatlari-silivri': 'prices',
  'silivri': 'delivery-silivri',
  'bayrampasa-pasta-siparisi': 'delivery-bayrampasa',
  '404': '404'
};
// Yalnızca Türkçesi olan köy/belde sayfaları: çeviride Silivri teslimat sayfasına gider
export const YALNIZ_TR = ['selimpasa-pasta-siparisi', 'kumburgaz-pasta-siparisi', 'degirmenkoy-pasta-siparisi', 'gumusyaka-canta-pasta-siparisi'];

export const HARF = /[A-Za-zÇĞİÖŞÜçğıöşüÂâ]{2}/;
const SATIR_ICI = new Set(['A', 'B', 'STRONG', 'EM', 'I', 'SPAN', 'BR', 'SMALL', 'SVG', 'IMG', 'MARK', 'CODE', 'WBR']);
const ATLA = new Set(['SCRIPT', 'STYLE', 'SVG', 'NOSCRIPT']);
export const OZELLIK = ['alt', 'title', 'aria-label', 'placeholder'];
export const sade = (s) => s.replace(/\s+/g, ' ').trim();
export const coz = (html) => parse(html, { comment: true, blockTextElements: { script: true, style: true, noscript: true, pre: true } });

const ogeler = (e) => e.childNodes.filter((c) => c.nodeType === 1);
const kendiYazisi = (e) => e.childNodes.some((c) => c.nodeType === 3 && HARF.test(c.rawText.replace(/&\w+;/g, '')));

// Bir öğenin içini "metin <1>bağlantı</1> metin" biçimine çevirir; etiketler ayrı tutulur.
export function kalip(e) {
  const etiketler = [];
  const gez = (n) => n.childNodes.map((c) => {
    if (c.nodeType === 3) return c.rawText;
    if (c.nodeType !== 1) return '';
    const no = etiketler.push(c);
    if (ATLA.has(c.tagName) || !c.childNodes.length) return `<${no}/>`;
    const ic = gez(c);
    return HARF.test(ic) || /\d/.test(ic) ? `<${no}>${ic}</${no}>` : `<${no}/>`;
  }).join('');
  return { metin: sade(gez(e)), etiketler };
}

// Sayfadaki çevrilecek birimleri sırayla verir: {tur:'ic', e} ya da {tur:'oz', e, ad}
export function* birimler(kok) {
  function* gez(e) {
    if (ATLA.has(e.tagName) || (e.classList && e.classList.contains('dil'))) return;
    for (const ad of OZELLIK) { const v = e.getAttribute && e.tagName && e.getAttribute(ad); if (v && HARF.test(v)) yield { tur: 'oz', e, ad, metin: sade(v) }; }
    const cocuk = ogeler(e);
    const satirIci = cocuk.every((c) => SATIR_ICI.has(c.tagName));
    if (kendiYazisi(e) && satirIci) {
      yield { tur: 'ic', e, ...kalip(e) };
      function* oz(n) { for (const c of ogeler(n)) { if (ATLA.has(c.tagName)) continue; for (const ad of OZELLIK) { const v = c.getAttribute(ad); if (v && HARF.test(v)) yield { tur: 'oz', e: c, ad, metin: sade(v) }; } yield* oz(c); } }
      yield* oz(e);
      return;
    }
    for (const c of e.childNodes) {
      if (c.nodeType === 1) yield* gez(c);
      else if (c.nodeType === 3 && HARF.test(c.rawText.replace(/&\w+;/g, ''))) yield { tur: 'metin', e: c, metin: sade(c.rawText) };
    }
  }
  yield* gez(kok);
}
const META = /^(description|author|geo\.placename|apple-mobile-web-app-title|og:title|og:description|og:image:alt|twitter:title|twitter:description|twitter:image:alt)$/;
export function* metalar(kok) {
  for (const m of kok.querySelectorAll('meta')) { const ad = m.getAttribute('name') || m.getAttribute('property') || ''; if (META.test(ad)) yield { e: m, metin: sade(m.getAttribute('content')) }; }
}
// JSON-LD içinde çevrilecek alanlar
export const LD_ALAN = new Set(['name', 'description', 'text', 'slogan', 'caption', 'headline', 'serviceType', 'alternateName', 'about', 'keywords']);
export function ldGez(o, f, yol = '') {
  if (Array.isArray(o)) return o.map((x) => ldGez(x, f, yol));
  if (o && typeof o === 'object') { const y = {}; for (const [k, v] of Object.entries(o)) y[k] = ldGez(v, f, k); return y; }
  return typeof o === 'string' ? f(o, yol) : o;
}
export const varlik = (s) => s.replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
export const duz = (s) => sade(varlik(s.replace(/<\/?\d+\/?>/g, '')));
