// Site görünümü: şablon, yazı tipi ve giriş videosu.
// Ayar KV'de tek kayıtta durur. Sayfa gönderilirken HTML'e burada işlenir; böylece
// ziyaretçi önce eski tasarımı görüp sonra yenisine geçmez.
import { CLOUD_NAME, json, requireAdmin } from './lib.js';

const KAYIT = 'site:gorunum';

// Şablonlar. "yazi": şablonun kendi yazı tipi, "renk": telefon tarayıcısının üst çubuğu.
export const SABLONLAR = [
  { id: 'vitrin', ad: 'Vitrin', grup: 'Ana tasarım', yazi: 'shrikhand', renk: '#4A0820', aciklama: 'Girişte 3D pastalar kendi kendine kurulur. Yazılan mesaj pastanın üstünde görünür. Pembe, limon, fıstık yeşili ve kiraz.' },
  { id: 'sahne', ad: 'Sahne', grup: 'Animasyonlu', yazi: 'archivo', renk: '#3A0A18', js: true, aciklama: 'Bordo zemin. Kaydırınca giriş fotoğrafı ekranı kaplar, pastalar yana doğru akar.' },
  { id: 'konfeti', ad: 'Konfeti', grup: 'Animasyonlu', yazi: 'baloo', renk: '#1D4ED8', js: true, aciklama: 'Neşeli renkler. Fareden kaçan şekerlemeler, zıplayan pastalar, konfeti patlaması.' },
  { id: 'akis', ad: 'Akış', grup: 'Animasyonlu', yazi: 'bricolage', renk: '#2C1245', js: true, aciklama: 'Lila ve mor. Girişte sürekli akan pasta sütunları, üst üste binen bölümler.' },
  { id: 'sade', ad: 'Sade', grup: 'Standart', yazi: 'onest', renk: '#FFFFFF', aciklama: 'Beyaz, ferah ve ortalı. Her müşterinin kolayca kullanacağı düzen.' },
  { id: 'dergi', ad: 'Dergi', grup: 'Standart', yazi: 'newsreader', renk: '#FFFFFF', aciklama: 'Dergi sayfası gibi. İnce çizgiler, serifli başlıklar, büyük fotoğraf.' },
  { id: 'fistik', ad: 'Fıstık', grup: 'Standart', yazi: 'young', renk: '#DCE7C6', aciklama: 'Fıstık yeşili ve çikolata. Yuvarlak köşeli büyük panolar.' },
  { id: 'lacivert', ad: 'Lacivert', grup: 'Kurumsal', yazi: 'plex', renk: '#10264A', aciklama: 'Lacivert giriş, bilgi şeridi ve öne alınmış sipariş formu. Firmalara uygun.' },
  { id: 'ofis', ad: 'Ofis', grup: 'Kurumsal', yazi: 'redhat', renk: '#0E4A41', aciklama: 'Menü solda sabit durur. Koyu yeşil, düzenli ve ciddi.' },
  { id: 'pudra', ad: 'Pudra', grup: 'Butik', yazi: 'bodoni', renk: '#F9E6E4', aciklama: 'Pudra pembesi ve bordo. Fotoğraf kenarları krema sıkılmış gibi dalgalı.' },
  { id: 'davetiye', ad: 'Davetiye', grup: 'Butik', yazi: 'gilda', renk: '#F2F5EE', aciklama: 'Düğün davetiyesi gibi. Çift çerçeve, ortalı yazı, koyu yeşil.' },
  { id: 'eski', ad: 'Katalog', grup: 'Önceki', yazi: 'sofia', renk: '#161616', aciklama: 'Önceki tasarım. Beyaz zemin, kalın siyah çizgiler, ürün kodları.' }
];

export const YAZILAR = [
  { id: 'shrikhand', ad: 'Shrikhand', aile: 'Shrikhand', kalin: 400, aciklama: 'Pastane tabelası gibi, dolgun' },
  { id: 'paytone', ad: 'Paytone', aile: 'Paytone One', kalin: 400, aciklama: 'Oyun yazısı gibi, yuvarlak' },
  { id: 'sofia', ad: 'Sofia Condensed', aile: 'Sofia Sans Extra Condensed', kalin: 800, aciklama: 'Dar ve kalın' },
  { id: 'archivo', ad: 'Archivo', aile: 'Archivo', kalin: 800, genis: '125%', aciklama: 'Geniş ve güçlü' },
  { id: 'baloo', ad: 'Baloo', aile: 'Baloo 2', kalin: 800, aciklama: 'Yuvarlak ve neşeli' },
  { id: 'grandstander', ad: 'Grandstander', aile: 'Grandstander', kalin: 800, aciklama: 'Elle yazılmış gibi' },
  { id: 'bricolage', ad: 'Bricolage', aile: 'Bricolage Grotesque', kalin: 700, aciklama: 'Modern ve karakterli' },
  { id: 'onest', ad: 'Onest', aile: 'Onest', kalin: 700, aciklama: 'Sade ve okunaklı' },
  { id: 'plex', ad: 'IBM Plex Sans', aile: 'IBM Plex Sans', kalin: 600, aciklama: 'Kurumsal ve düzenli' },
  { id: 'redhat', ad: 'Red Hat', aile: 'Red Hat Display', kalin: 700, aciklama: 'Kurumsal ve yuvarlak' },
  { id: 'newsreader', ad: 'Newsreader', aile: 'Newsreader', kalin: 400, aciklama: 'Gazete tarzı serifli' },
  { id: 'young', ad: 'Young Serif', aile: 'Young Serif', kalin: 400, aciklama: 'Kalın ve sıcak serifli' },
  { id: 'bodoni', ad: 'Bodoni', aile: 'Bodoni Moda', kalin: 500, aciklama: 'İnce, şık ve moda' },
  { id: 'gilda', ad: 'Gilda', aile: 'Gilda Display', kalin: 400, aciklama: 'Klasik ve zarif' }
];

const VARSAYILAN = { sablon: 'vitrin', yazi: 'sablon', video: null };
const sablonBul = (id) => SABLONLAR.find((s) => s.id === id);
const yaziBul = (id) => YAZILAR.find((y) => y.id === id);

// Cloudinary video kimliği: yalnızca harf, rakam ve / _ - . (adres birleştirirken güvenli)
const VIDEO_ID_RE = /^[A-Za-z0-9_-]+(?:[/.][A-Za-z0-9_-]+){0,6}$/;

function videoTemizle(v) {
  if (!v || typeof v !== 'object') return null;
  const surum = Number(v.surum);
  if (typeof v.id !== 'string' || v.id.length > 200 || !VIDEO_ID_RE.test(v.id)) return null;
  if (!Number.isSafeInteger(surum) || surum <= 0) return null;
  return { id: v.id, surum, acik: v.acik !== false };
}

export function ayarTemizle(ham) {
  const a = ham && typeof ham === 'object' ? ham : {};
  return {
    sablon: sablonBul(a.sablon) ? a.sablon : VARSAYILAN.sablon,
    yazi: a.yazi === 'sablon' || yaziBul(a.yazi) ? a.yazi : VARSAYILAN.yazi,
    video: videoTemizle(a.video)
  };
}

async function ayarOku(env, secenek) {
  return ayarTemizle(await env.JOBS.get(KAYIT, { type: 'json', ...secenek }));
}

// KV yavaşlar ya da hata verirse site varsayılan tasarımla açılmaya devam eder.
async function ayarOkuGuvenli(env) {
  let zaman;
  try {
    return await Promise.race([
      ayarOku(env, { cacheTtl: 60 }),
      new Promise((_, red) => { zaman = setTimeout(() => red(new Error('KV zaman aşımı')), 1500); })
    ]);
  } catch (hata) {
    console.error('gorunum', hata?.message || hata);
    return { ...VARSAYILAN };
  } finally {
    clearTimeout(zaman);
  }
}

// ───────────────────────── /api/gorunum (yalnızca yönetici) ─────────────────────────
export async function gorunum(request, env) {
  if (request.method !== 'POST') return json(405, { error: 'Yalnızca POST desteklenir' });
  const yetkisiz = requireAdmin(request, env);
  if (yetkisiz) return yetkisiz;

  let govde = null;
  try { govde = await request.json(); } catch (_) { /* aşağıda ele alınır */ }
  if (!govde || typeof govde !== 'object') return json(400, { error: 'Geçersiz istek' });

  if (govde.islem === 'oku') {
    return json(200, { ayar: await ayarOku(env), sablonlar: SABLONLAR, yazilar: YAZILAR });
  }
  if (govde.islem === 'video') {
    const video = videoTemizle(govde.video);
    return video ? json(200, { video, adresler: videoAdresleri(video) }) : json(400, { error: 'Video bilgisi geçersiz' });
  }
  if (govde.islem !== 'kaydet' || !govde.ayar) return json(400, { error: 'Geçersiz istek' });

  const istenen = govde.ayar;
  if (!sablonBul(istenen.sablon)) return json(400, { error: 'Bilinmeyen şablon' });
  if (istenen.yazi !== 'sablon' && !yaziBul(istenen.yazi)) return json(400, { error: 'Bilinmeyen yazı tipi' });
  if (istenen.video && !videoTemizle(istenen.video)) return json(400, { error: 'Video bilgisi geçersiz' });

  const ayar = ayarTemizle(istenen);
  await env.JOBS.put(KAYIT, JSON.stringify(ayar));
  return json(200, { ayar });
}

// ───────────────────────── Sayfaya işleme ─────────────────────────
export function videoAdresleri(video) {
  const kok = `https://res.cloudinary.com/${CLOUD_NAME}/video/upload`;
  const yol = `v${video.surum}/${video.id}`;
  return {
    buyuk: `${kok}/c_limit,w_1280,du_30,ac_none,vc_h264,q_auto:eco,f_mp4/${yol}.mp4`,
    kucuk: `${kok}/c_limit,w_720,du_30,ac_none,vc_h264,q_auto:eco,f_mp4/${yol}.mp4`,
    kapak: `${kok}/so_0,c_limit,w_1280,q_auto,f_jpg/${yol}.jpg`
  };
}

// Pastanın üstündeki el yazısı (yalnızca 3D sahnede kullanılır)
const EL_YAZISI = `<style>@font-face{font-family:Caveat;font-weight:700;src:url(/assets/fonts/5b59be73.woff2) format('woff2');unicode-range:U+0100-0130,U+0132-02BA}@font-face{font-family:Caveat;font-weight:700;src:url(/assets/fonts/8a01467a.woff2) format('woff2');unicode-range:U+0000-00FF,U+0131}</style>`;

// Diğer dillerdeki sayfalar (scripts/diller/uret.mjs üretir). Arapça ve Rusça harfler şablonların
// yazı tiplerinde olmadığı için bu dillerin kendi yazı tipi kullanılır; Arapçada stil sağdan soladır.
const DILLER = {
  en: { kapak: 'Red heart cake with white cream and cherries; it says “Happy Birthday!”', video: 'Pastacihanı video' },
  ar: { yazi: 'ar', rtl: true, onyukle: ['y-lalezar-arabic', 'y-readex-arabic'], kapak: 'كيكة حمراء على شكل قلب بالكريمة البيضاء والكرز، مكتوب عليها «عيد ميلاد سعيد»', video: 'فيديو Pastacihanı' },
  ru: { yazi: 'ru', onyukle: ['y-rubik-cyrillic', 'y-onest-c-cyrillic'], kapak: 'Красный торт-сердце с белым кремом и вишней, надпись «С днём рождения!»', video: 'Видео Pastacihanı' }
};

const YONETIM = /^\/(claudeninsahibiagritutaklimi|icerik)(\.html)?$/;

export async function sayfa(request, env) {
  const url = new URL(request.url);
  if (request.method !== 'GET' && request.method !== 'HEAD') return env.ASSETS.fetch(request);
  if (YONETIM.test(url.pathname)) return env.ASSETS.fetch(request);

  // Tarayıcının sakladığı kopya, şablon değişmişse kullanılmasın: koşullu istek burada değerlendirilir.
  const basliklar = new Headers(request.headers);
  const eskiEtiket = basliklar.get('if-none-match');
  basliklar.delete('if-none-match');
  basliklar.delete('if-modified-since');
  const yanit = await env.ASSETS.fetch(new Request(request, { headers: basliklar }));
  if (!(yanit.headers.get('content-type') || '').includes('text/html')) return yanit;

  let ayar = await ayarOkuGuvenli(env);
  // Yönetim ekranındaki önizleme: ayarı kaydetmeden ?sablon=...&yazi=... ile gösterir.
  const onSablon = url.searchParams.get('sablon');
  const onYazi = url.searchParams.get('yazi');
  const onizleme = Boolean(sablonBul(onSablon) || onYazi === 'sablon' || yaziBul(onYazi));
  if (onizleme) ayar = ayarTemizle({ ...ayar, sablon: onSablon || ayar.sablon, yazi: onYazi || (onSablon ? 'sablon' : ayar.yazi) });

  const sablon = sablonBul(ayar.sablon);
  const [, dilKodu, dilYolu] = url.pathname.match(/^\/(en|ar|ru)(?:\/(.*))?$/) || [];
  const dil = DILLER[dilKodu];
  const yazi = (dil && dil.yazi) || (ayar.yazi === 'sablon' ? sablon.yazi : ayar.yazi);
  const stil = dil && dil.rtl ? '/assets/css/rtl' : '/assets/css';
  const videoAcik = ayar.video && ayar.video.acik;
  const degisik = sablon.id !== 'eski' || yazi !== 'sofia' || videoAcik;
  const cikti = new Response(yanit.body, yanit);
  if (onizleme) {
    cikti.headers.set('X-Robots-Tag', 'noindex');
    cikti.headers.set('Cache-Control', 'no-store');
  }

  const etiket = yanit.headers.get('etag');
  if (etiket && !onizleme) {
    const imza = `${sablon.id}.${yazi}.${videoAcik ? ayar.video.surum : 0}`;
    const yeni = `W/"${etiket.replace(/^W\//, '').replace(/"/g, '')}-${imza}"`;
    cikti.headers.set('ETag', yeni);
    if (yanit.status === 200 && eskiEtiket && eskiEtiket.split(',').some((e) => e.trim() === yeni)) {
      return new Response(null, { status: 304, headers: cikti.headers });
    }
  }
  if (!degisik) return cikti;

  const ek = [];
  if (sablon.id !== 'eski') {
    ek.push(`<link rel="stylesheet" href="${stil}/sablon-ortak.css">`, `<link rel="stylesheet" href="${stil}/sablon-${sablon.id}.css">`);
  }
  ek.push(`<link rel="stylesheet" href="/assets/css/yazi-${yazi}.css">`);
  if (sablon.js) ek.push('<script defer src="/assets/js/hareket.js"></script>');
  // Vitrin'in girişi: 3D pasta sahnesi (yönetimden video açıksa onun yerine video oynar)
  const anasayfa = url.pathname === '/' || url.pathname === '/index.html' || (dil && (!dilYolu || dilYolu === 'index.html'));
  const pasta = anasayfa && sablon.id === 'vitrin' && !videoAcik;
  const onyukle = dil && dil.onyukle ? dil.onyukle : yazi === 'shrikhand' ? ['y-shrikhand', 'y-figtree'] : [];
  if (onyukle.length) ek.unshift(...onyukle.map((d) => `<link rel="preload" href="/assets/fonts/${d}.woff2" as="font" type="font/woff2" crossorigin>`));
  if (pasta) ek.push(EL_YAZISI, '<script async src="/assets/js/three.min.js"></script>', '<script defer src="/assets/js/pasta-giris.js"></script>');

  const donustur = new HTMLRewriter()
    .on('html', { element(e) {
      e.setAttribute('data-sablon', sablon.id);
      e.setAttribute('data-yazi', yazi);
      if (/^\/(tasarla|(en|ar|ru)\/design-your-cake)(\.html)?$/.test(url.pathname)) e.setAttribute('data-sayfa', 'tasarla');
      else if (anasayfa) e.setAttribute('data-sayfa', 'anasayfa');
    } })
    .on('meta[name="theme-color"]', { element(e) { e.setAttribute('content', sablon.renk); } })
    .on('head', { element(e) { e.append(ek.join('\n') + '\n', { html: true }); } });
  // Sofia seçili değilse onun ön yüklemesi boşuna indirilmesin
  if (yazi !== 'sofia') donustur.on('link[rel="preload"][as="font"]', { element(e) { e.remove(); } });
  if (pasta) {
    donustur
      .on('link[rel="preload"][as="image"]', { element(e) { e.remove(); } })
      .on('.giris-foto', { element(e) { e.setAttribute('data-pasta', ''); } })
      .on('.giris-foto img', { element(e) { e.setAttribute('src', `/assets/img/pasta-kapak${dil ? '-' + dilKodu : ''}.webp`); e.setAttribute('alt', dil ? dil.kapak : 'Kirazlı, beyaz kremalı kırmızı kalp pasta; üstünde “İyi ki doğdun!” yazıyor'); e.setAttribute('width', '900'); e.setAttribute('height', '900'); } })
      .on('.giris-foto .kod', { element(e) { e.remove(); } });
  }
  if (videoAcik) {
    const v = videoAdresleri(ayar.video);
    donustur
      .on('.giris-foto', { element(e) { e.setAttribute('data-video', v.buyuk); e.setAttribute('data-video-kucuk', v.kucuk); } })
      .on('.giris-foto img', { element(e) { e.setAttribute('src', v.kapak); e.setAttribute('alt', dil ? dil.video : 'Pastacihanı tanıtım videosu'); e.removeAttribute('width'); e.removeAttribute('height'); } })
      .on('.giris-foto .kod', { element(e) { e.remove(); } });
  }
  return donustur.transform(cikti);
}
