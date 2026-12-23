// Çevrilecek bütün Türkçe metinleri sırayla yazar: node scripts/diller/listele.mjs > liste.txt
import fs from 'node:fs';
import { SAYFALAR, birimler, metalar, coz, sade, duz, ldGez, LD_ALAN, HARF, varlik } from './ortak.mjs';
const S = new Map(); const ekle = (m, s) => { if (HARF.test(m) && !S.has(m)) S.set(m, s); };
const ld = new Map();
for (const s of Object.keys(SAYFALAR)) {
  const k = coz(fs.readFileSync(s + '.html', 'utf8').replace(/\r\n/g, '\n'));
  ekle(sade(k.querySelector('title').rawText), s);
  for (const m of metalar(k)) ekle(m.metin, s);
  for (const b of birimler(k.querySelector('body'))) ekle(b.metin, s);
  for (const j of k.querySelectorAll('script[type="application/ld+json"]')) ldGez(JSON.parse(j.rawText), (v, y) => { if (LD_ALAN.has(y) && HARF.test(v)) ld.set(sade(v), s); return v; });
}
const duzler = new Set([...S.keys()].map(duz));
for (const [v, s] of ld) if (!duzler.has(duz(v))) ekle(v, 'LD ' + s);
let i = 0, son = ''; for (const [m, s] of S) { if (s !== son) console.log('## ' + (son = s)); console.log(++i + '|' + m); }
