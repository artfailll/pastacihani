// Netlify Functions'tan taşınan uç noktalar.
// Netlify'daki "arka plan fonksiyonu" yapısı yerine uzun işler isteğin içinde tamamlanır:
// başlatma isteği iş bitince { jobId } döner, durum uç noktası sonucu KV'den okur.
// Sayfalardaki mevcut "başlat + durum sorgula" akışı olduğu gibi çalışır.
import { Buffer } from 'node:buffer';
import {
  IMAGE_URL_RE, JOB_ID_RE, CLOUD_NAME,
  createAdminToken, json, jobStatus, jobStore, requireAdmin, safeEqual, sameOrigin,
  sleep, uploadToCloudinary
} from './lib.js';

const openaiBase = (env) => (env.OPENAI_BASE_URL || 'https://api.openai.com').replace(/\/$/, '');

async function readJson(request) {
  try { return await request.json(); } catch (_) { return null; }
}

// ───────────────────────── Yönetici girişi ─────────────────────────
export async function adminAuth(request, env) {
  if (request.method !== 'POST') return json(405, { error: 'Yalnızca POST desteklenir' });
  if (!sameOrigin(request)) return json(403, { error: 'Geçersiz istek kaynağı' });
  if (!env.ADMIN_PASSWORD || !env.ADMIN_SESSION_SECRET) {
    return json(503, { error: 'Yönetim girişi henüz yapılandırılmadı' });
  }
  const body = await readJson(request);
  if (!body) return json(400, { error: 'Geçersiz istek' });
  const password = typeof body.password === 'string' ? body.password : '';
  if (!safeEqual(password, env.ADMIN_PASSWORD)) return json(401, { error: 'Şifre yanlış' });
  return json(200, { token: createAdminToken(env), expiresIn: 8 * 60 * 60 });
}

// ───────────────────────── AI Instagram açıklaması ─────────────────────────
export async function aiCaption(request, env) {
  if (request.method !== 'POST') return json(405, { error: 'Yalnızca POST desteklenir' });
  const unauthorized = requireAdmin(request, env);
  if (unauthorized) return unauthorized;
  if (!env.OPENAI_API_KEY) return json(503, { error: 'Yapay zekâ servisi yapılandırılmadı' });

  try {
    const { imageUrl, category } = (await readJson(request)) || {};
    if (!/^https:\/\/res\.cloudinary\.com\/do7gjdvb0\//.test(imageUrl || '')) {
      return json(400, { error: 'Geçersiz görsel adresi' });
    }
    const today = new Intl.DateTimeFormat('tr-TR', { dateStyle: 'full', timeZone: 'Europe/Istanbul' }).format(new Date());
    const safeCategory = String(category || 'özel tasarım pasta').replace(/[\r\n<>]/g, ' ').slice(0, 80);
    const prompt = [
      `Bugün ${today}. Sen Pastacihanı'nın deneyimli Instagram içerik yazarısın.`,
      `Fotoğraftaki ${safeCategory} pastasını dikkatle incele; yalnızca gerçekten gördüğün renk, süsleme, tema ve detayları kullan.`,
      'Türkçe, samimi, iştah açıcı ve 850-1400 karakter arasında bir Instagram açıklaması yaz.',
      'İlk satır kaydırmayı durduracak kısa ve merak uyandıran bir giriş olsun; yanıltıcı clickbait kullanma.',
      'Pastaya ve kutlamaya özgü, sıcak ve inandırıcı küçük bir hikâye kur. Kişi adı, yaş, sipariş nedeni veya müşteri sözü uydurma.',
      'Türkiye\'deki güncel mevsimsel ya da kültürel havaya yalnızca doğal biçimde uyuyorsa değin. Siyasi, trajik veya hassas gündem kullanma; güncel olduğu belirsiz olay, kişi, akım ya da haber uydurma.',
      'Kısa paragraflar ve ölçülü emoji kullan. Sonlara doğru takipçiye pastayı kiminle paylaşacağını veya en sevdiği detayı sor; kaydetme ya da paylaşma çağrısını doğal biçimde ekle.',
      'Teslimatı yalnızca Silivri ve çevresi olarak anlat. Sonunda ayrı satırda "Sipariş: 0554 810 63 01" yaz.',
      'En fazla 5 hashtag kullan. Bunlardan biri mutlaka #pastacihani, biri #silivripasta olsun; kalanlar sadece fotoğraftaki pasta ve kutlama türüyle ilgili olsun. Alakasız #fyp, #viral veya #kesfet etiketleri kullanma.',
      'Sadece yayımlanacak açıklamayı yaz; başlık, analiz veya tırnak işareti ekleme.'
    ].join(' ');

    const res = await fetch(`${openaiBase(env)}/v1/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env.OPENAI_API_KEY}` },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [{
          role: 'user',
          content: [
            { type: 'text', text: prompt },
            { type: 'image_url', image_url: { url: imageUrl } }
          ]
        }],
        max_tokens: 750,
        temperature: 0.85
      })
    });
    const data = await res.json();
    const caption = data.choices?.[0]?.message?.content?.trim();
    if (caption) return json(200, { caption });
    return json(502, { error: 'Açıklama üretilemedi' });
  } catch (err) {
    console.error('ai-caption:', err?.message || err);
    return json(500, { error: 'Açıklama üretilirken bir hata oluştu' });
  }
}

// ───────────────────────── Instagram için AI rötuş ─────────────────────────
async function runArtwork(job, env) {
  const normalizedSourceUrl = job.imageUrl.replace('/image/upload/', '/image/upload/w_1536,h_1536,c_limit,q_92,f_jpg/');
  const source = await fetch(normalizedSourceUrl, { signal: AbortSignal.timeout(30_000) });
  if (!source.ok) throw new Error(`source:${source.status}`);
  const bytes = await source.arrayBuffer();
  if (!bytes.byteLength || bytes.byteLength > 16_000_000) throw new Error('source:size');

  const prompt = [
    `Bu ${job.category || 'özel tasarım pasta'} fotoğrafını premium bir pastane Instagram paylaşımı için profesyonelce rötuşla.`,
    'Pastanın gerçek şeklini, kat sayısını, renklerini, süslerini, üzerindeki yazıyı ve özgün el işçiliğini aynen koru; yeni süs, yazı, kişi, el veya ürün ekleme.',
    'Işık, beyaz dengesi, netlik ve iştah açıcı doku doğal görünsün. Arka planı zarif, sade, koyu bordo ile sıcak nötr tonlarda stüdyo ortamına dönüştür.',
    'Dikey 2:3 kompozisyon kullan; pasta ortada ve eksiksiz kalsın, üstte logo için temiz bir güvenli alan, altta kısa metin için boşluk bırak.',
    'Logo, filigran, marka adı veya yeni metin üretme. Fotoğraf gerçek bir ürün çekimi gibi olsun; aşırı yapay, plastik veya kusursuz görünmesin.'
  ].join(' ');

  const form = new FormData();
  form.append('model', 'gpt-image-2');
  form.append('image[]', new Blob([bytes], { type: 'image/jpeg' }), 'pasta.jpg');
  form.append('prompt', prompt);
  form.append('size', '1024x1536');
  form.append('quality', 'medium');
  form.append('output_format', 'jpeg');
  form.append('output_compression', '88');
  const generated = await fetch(`${openaiBase(env)}/v1/images/edits`, {
    method: 'POST', headers: { Authorization: `Bearer ${env.OPENAI_API_KEY}` }, body: form,
    signal: AbortSignal.timeout(180_000)
  });
  const data = await generated.json();
  const b64 = data?.data?.[0]?.b64_json;
  if (!generated.ok || !b64) throw new Error(`OpenAI:${generated.status}:${data?.error?.code || data?.error?.type || 'no_image'}`);
  return uploadToCloudinary(b64, 'image/jpeg', 'instagram-ai.jpg', 'instagram-ai', 'instagram-ai,pastacihani-ai');
}

export async function instagramArtwork(request, env) {
  if (request.method !== 'POST') return json(405, { error: 'Yalnızca POST desteklenir' });
  const unauthorized = requireAdmin(request, env);
  if (unauthorized) return unauthorized;
  if (!env.OPENAI_API_KEY) return json(503, { error: 'OpenAI bağlantısı yapılandırılmadı' });
  const body = (await readJson(request)) || {};
  if (!IMAGE_URL_RE.test(body.imageUrl || '')) return json(400, { error: 'Geçersiz görsel adresi' });

  const store = jobStore(env, 'instagram-artwork-jobs');
  const jobId = crypto.randomUUID();
  const job = {
    imageUrl: body.imageUrl,
    category: String(body.category || 'özel tasarım pasta').replace(/[\r\n<>]/g, ' ').slice(0, 80)
  };
  try {
    const imageUrl = await runArtwork(job, env);
    await store.set(jobId, { status: 'completed', imageUrl, completedAt: Date.now() });
  } catch (error) {
    console.error('instagram artwork:', jobId, error?.message || error);
    await store.set(jobId, { status: 'failed', error: 'AI rötuş şu anda tamamlanamadı.', failedAt: Date.now() }).catch(() => {});
  }
  return json(202, { jobId });
}

export async function instagramArtworkStatus(request, env) {
  if (request.method !== 'POST') return json(405, { error: 'Yalnızca POST desteklenir' });
  const unauthorized = requireAdmin(request, env);
  if (unauthorized) return unauthorized;
  const { jobId = '' } = (await readJson(request)) || {};
  if (!JOB_ID_RE.test(jobId)) return json(400, { error: 'Geçersiz iş kimliği' });
  try {
    return await jobStatus(jobStore(env, 'instagram-artwork-jobs'), jobId,
      (job) => ({ status: 'completed', imageUrl: job.imageUrl }));
  } catch (error) {
    console.error('instagram artwork status:', error?.message || error);
    return json(500, { error: 'AI rötuş durumu alınamadı' });
  }
}

// ───────────────────────── Instagram Reel + Story paylaşımı ─────────────────────────
const GRAPH_VERSION = 'v26.0';
const REEL_TEMPLATE = 'v1787165692/system/reel-template-v2.mp4';
const BRAND_LOGO_LAYER = 'system:brand-logo-round-v1';

function cloudinaryPublicId(imageUrl) {
  const parsed = new URL(imageUrl);
  if (parsed.protocol !== 'https:' || parsed.hostname !== 'res.cloudinary.com') throw new Error('Cloudinary:invalid_image');
  const marker = `/${CLOUD_NAME}/image/upload/`;
  const start = parsed.pathname.indexOf(marker);
  if (start < 0) throw new Error('Cloudinary:invalid_image');
  const rest = parsed.pathname.slice(start + marker.length);
  const version = rest.match(/(?:^|\/)v\d+\/(.+)$/);
  if (!version?.[1]) throw new Error('Cloudinary:image_version_missing');
  const publicId = decodeURIComponent(version[1]).replace(/\.[a-z0-9]+$/i, '');
  if (!publicId || !/^[\p{L}\p{N}_./-]+$/u.test(publicId)) throw new Error('Cloudinary:invalid_public_id');
  return publicId.replaceAll('/', ':');
}

function buildReelVideoUrl(imageUrl, montageStyle = 'cinematic') {
  const photoLayer = cloudinaryPublicId(imageUrl);
  let photoTransformation = 'c_fill,g_center,h_720,w_610,r_32';
  if (montageStyle === 'zoom') photoTransformation = 'c_fill,g_center,h_750,w_630,r_38,e_sharpen:80';
  else if (montageStyle === 'luxury_gold') photoTransformation = 'c_fill,g_center,h_710,w_600,r_36,b_rgb:DDB977';
  else if (montageStyle === 'split') photoTransformation = 'c_fill,g_center,h_700,w_590,r_24';

  const transformations = [
    'c_fill,g_center,h_1280,w_720',
    `l_${photoLayer}`,
    photoTransformation,
    'fl_layer_apply,g_center,y_-15',
    `l_${BRAND_LOGO_LAYER}`,
    'c_fill,g_center,h_118,w_118',
    'fl_layer_apply,g_north_west,x_40,y_40',
    'q_auto:good,vc_h264,ac_aac,f_mp4'
  ].join('/');
  return `https://res.cloudinary.com/${CLOUD_NAME}/video/upload/${transformations}/${REEL_TEMPLATE}`;
}

function buildStoryImageUrl(imageUrl, seed = Date.now()) {
  const logo = `l_${BRAND_LOGO_LAYER}/c_thumb,g_center,h_150,w_150,r_max/fl_layer_apply,g_north_east,x_44,y_54`;
  const styles = [
    `w_1080,h_1920,c_pad,g_center,b_rgb:FBF6F2,q_auto:good,f_jpg/${logo}`,
    `w_1080,h_1920,c_pad,g_center,b_rgb:351421,q_auto:good,f_jpg/${logo}`,
    `w_1080,h_1920,c_pad,g_center,b_rgb:F5E9EC,q_auto:good,f_jpg/${logo}`,
    `w_1080,h_1920,c_pad,g_center,b_rgb:FAF3E6,q_auto:good,f_jpg/${logo}`
  ];
  return imageUrl.replace('/image/upload/', `/image/upload/${styles[seed % styles.length]}/`);
}

function normalizeCaption(value) {
  const input = String(value || '').replace(/\u0000/g, '').trim();
  const foundTags = input.match(/#[\p{L}\p{N}_]+/gu) || [];
  const body = input.replace(/#[\p{L}\p{N}_]+/gu, '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();

  const exploreHooks = [
    '✨ Silivri’nin en çok konuşulan özel tasarım pastası!',
    '🎂 Bu detaylara hazır mısınız? Özel sipariş tasarımımız.',
    '💎 Kişiye özel butik pasta sanatı · Pastacihanı',
    '🎉 Özel günleriniz için tatlı bir dokunuş!'
  ];
  const hook = exploreHooks[Math.floor(Math.random() * exploreHooks.length)];
  const formattedBody = body.startsWith('✨') || body.startsWith('🎂') ? body : `${hook}\n\n${body}`;

  const tagPool = [
    '#pastacihani', '#silivripasta', '#butikpasta', '#silivriozeltasarim', '#ozeltasarimpasta', '#silivri',
    '#kumburgazpasta', '#catalcapasta', '#pastagörseli', '#kesfet', '#kesfetteyiz', '#pastasiparisi'
  ];
  const tags = ['#pastacihani'];
  for (const tag of foundTags) {
    const normalized = tag.toLocaleLowerCase('tr-TR');
    if (normalized === '#pastacihani') continue;
    if (!tags.some((e) => e.toLocaleLowerCase('tr-TR') === normalized)) tags.push(tag);
    if (tags.length === 5) break;
  }
  const shuffledPool = [...tagPool].sort(() => 0.5 - Math.random());
  for (const fallback of shuffledPool) {
    if (tags.length >= 6) break;
    if (!tags.some((e) => e.toLocaleLowerCase('tr-TR') === fallback)) tags.push(fallback);
  }

  const tagLine = tags.join(' ');
  const maxBodyLength = 2200 - tagLine.length - 2;
  let safeBody = formattedBody.slice(0, maxBodyLength).trim();
  if (formattedBody.length > maxBodyLength) safeBody = safeBody.replace(/\s+\S*$/, '').trimEnd() + '…';
  return `${safeBody}${safeBody ? '\n\n' : ''}${tagLine}`;
}

async function graph(path, options = {}) {
  const result = await fetch(`https://graph.facebook.com/${GRAPH_VERSION}/${path}`, {
    ...options, signal: AbortSignal.timeout(30_000)
  });
  const data = await result.json();
  if (!result.ok || data.error) throw new Error(`Meta:${result.status}:${data?.error?.code || 'unknown'}`);
  return data;
}

// Cloudflare ücretsiz planda bir istek en fazla 50 dış istek yapabilir.
// Bu yüzden bekleme aralıkları Netlify'dakinden biraz uzun, deneme sayıları daha az tutuldu.
async function waitForCloudinaryVideo(videoUrl) {
  for (let attempt = 0; attempt < 12; attempt++) {
    const result = await fetch(videoUrl, { method: 'HEAD', signal: AbortSignal.timeout(25_000) }).catch(() => null);
    if (result?.ok && /video\/mp4/i.test(result.headers.get('content-type') || '')) return;
    await sleep(8_000);
  }
  throw new Error('Cloudinary:video_not_ready');
}

async function waitForContainer(containerId, pageToken) {
  for (let attempt = 0; attempt < 14; attempt++) {
    const status = await graph(`${containerId}?fields=status_code,status&access_token=${encodeURIComponent(pageToken)}`);
    if (status.status_code === 'FINISHED') return;
    if (['ERROR', 'EXPIRED'].includes(status.status_code)) throw new Error(`Meta:container_${status.status_code.toLowerCase()}`);
    await sleep(attempt < 3 ? 5_000 : 10_000);
  }
  throw new Error('Meta:container_timeout');
}

async function publishContainer(igId, creationId, pageToken) {
  const published = await graph(`${igId}/media_publish`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ creation_id: creationId, access_token: pageToken })
  });
  if (!published.id) throw new Error('Meta:publish_no_id');
  return published.id;
}

async function runInstagramPost(job, env) {
  const videoUrl = buildReelVideoUrl(job.imageUrl, job.montageStyle || 'cinematic');
  await waitForCloudinaryVideo(videoUrl);

  const pages = await graph(`me/accounts?access_token=${encodeURIComponent(env.INSTAGRAM_TOKEN)}`);
  if (!pages.data?.[0]) throw new Error('Meta:no_page');
  const pageToken = pages.data[0].access_token, pageId = pages.data[0].id;
  const page = await graph(`${pageId}?fields=instagram_business_account&access_token=${encodeURIComponent(pageToken)}`);
  const igId = page.instagram_business_account?.id;
  if (!igId) throw new Error('Meta:no_instagram_account');

  const reel = await graph(`${igId}/media`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      media_type: 'REELS', video_url: videoUrl, caption: normalizeCaption(job.caption),
      share_to_feed: true, access_token: pageToken
    })
  });
  if (!reel.id) throw new Error('Meta:reel_container_no_id');
  await waitForContainer(reel.id, pageToken);
  const reelId = await publishContainer(igId, reel.id, pageToken);

  const storyImageUrl = buildStoryImageUrl(job.imageUrl, Date.now());
  const story = await graph(`${igId}/media`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ image_url: storyImageUrl, media_type: 'STORIES', access_token: pageToken })
  });
  if (!story.id) throw new Error('Meta:story_container_no_id');
  await waitForContainer(story.id, pageToken);
  const storyId = await publishContainer(igId, story.id, pageToken);
  return { reelId, storyId, videoUrl, storyImageUrl };
}

export async function instagramPost(request, env) {
  if (request.method !== 'POST') return json(405, { error: 'Yalnızca POST desteklenir' });
  const unauthorized = requireAdmin(request, env);
  if (unauthorized) return unauthorized;
  if (!env.INSTAGRAM_TOKEN) return json(503, { error: 'Instagram bağlantısı yapılandırılmadı' });
  const body = (await readJson(request)) || {};
  if (!IMAGE_URL_RE.test(body.imageUrl || '')) return json(400, { error: 'Geçersiz görsel adresi' });

  const store = jobStore(env, 'instagram-publish-jobs');
  const jobId = crypto.randomUUID();
  const job = {
    imageUrl: body.imageUrl,
    montageStyle: String(body.montageStyle || 'cinematic'),
    caption: String(body.caption || '').slice(0, 5000)
  };
  try {
    const result = await runInstagramPost(job, env);
    await store.set(jobId, { status: 'completed', ...result, completedAt: Date.now() });
    console.info('instagram Reel + Story completed', { jobId });
  } catch (error) {
    console.error('instagram post:', jobId, error?.message || error);
    await store.set(jobId, {
      status: 'failed', error: 'Reel veya Story yayınlanamadı. Lütfen tekrar deneyin.', failedAt: Date.now()
    }).catch(() => {});
  }
  return json(202, { jobId });
}

export async function instagramPostStatus(request, env) {
  if (request.method !== 'POST') return json(405, { error: 'Yalnızca POST desteklenir' });
  const unauthorized = requireAdmin(request, env);
  if (unauthorized) return unauthorized;
  const { jobId = '' } = (await readJson(request)) || {};
  if (!JOB_ID_RE.test(jobId)) return json(400, { error: 'Geçersiz iş kimliği' });
  try {
    return await jobStatus(jobStore(env, 'instagram-publish-jobs'), jobId,
      () => ({ status: 'completed', reel: true, story: true }));
  } catch (error) {
    console.error('instagram status:', error?.message || error);
    return json(500, { error: 'Paylaşım durumu alınamadı' });
  }
}

// ───────────────────────── 3D tasarımdan gerçekçi pasta görseli ─────────────────────────
const MAX_BODY_BYTES = 4_500_000;

function parseImage(dataUrl) {
  const match = /^data:image\/(png|jpeg);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl || '');
  if (!match) throw new Error('Görsel biçimi desteklenmiyor');
  const buffer = Buffer.from(match[2], 'base64');
  if (!buffer.length || buffer.length > 3_200_000) throw new Error('Görsel boyutu geçersiz');
  return { buffer, type: match[1] === 'png' ? 'image/png' : 'image/jpeg' };
}

async function generateWithOpenAI({ env, buffer, type, prompt }) {
  const form = new FormData();
  form.append('model', 'gpt-image-2');
  form.append('image[]', new Blob([buffer], { type }), `pastacihani-tasarim.${type === 'image/png' ? 'png' : 'jpg'}`);
  form.append('prompt', prompt);
  form.append('size', '1024x1024');
  form.append('quality', 'medium');
  form.append('output_format', 'jpeg');
  form.append('output_compression', '88');
  const result = await fetch(`${openaiBase(env)}/v1/images/edits`, {
    method: 'POST', headers: { Authorization: `Bearer ${env.OPENAI_API_KEY}` }, body: form,
    signal: AbortSignal.timeout(150_000)
  });
  const data = await result.json();
  const image = data?.data?.[0]?.b64_json;
  if (!result.ok || !image) throw new Error(`OpenAI:${result.status}:${data?.error?.code || data?.error?.type || 'no_image'}`);
  return { image, mimeType: 'image/jpeg' };
}

async function generateWithGemini({ env, buffer, type, prompt }) {
  const baseUrl = (env.GOOGLE_GEMINI_BASE_URL || 'https://generativelanguage.googleapis.com').replace(/\/$/, '');
  const model = env.GEMINI_IMAGE_MODEL || 'gemini-3.1-flash-lite-image';
  const result = await fetch(`${baseUrl}/v1beta/models/${model}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }, { inline_data: { mime_type: type, data: buffer.toString('base64') } }] }],
      generationConfig: { responseModalities: ['TEXT', 'IMAGE'] }
    }),
    signal: AbortSignal.timeout(150_000)
  });
  const data = await result.json();
  const parts = data?.candidates?.[0]?.content?.parts || [];
  const imagePart = [...parts].reverse().find((part) => part.inlineData?.data || part.inline_data?.data);
  const inline = imagePart?.inlineData || imagePart?.inline_data;
  if (!result.ok || !inline?.data) {
    const detail = String(data?.error?.message || data?.error?.status || data?.promptFeedback?.blockReason || 'no_image').slice(0, 300);
    throw new Error(`Gemini:${result.status}:${detail}`);
  }
  return { image: inline.data, mimeType: inline.mimeType || inline.mime_type || 'image/png' };
}

export async function realisticCake(request, env) {
  if (request.method !== 'POST') return json(405, { error: 'Yalnızca POST desteklenir' });
  if (!sameOrigin(request)) return json(403, { error: 'Geçersiz istek kaynağı' });
  if (Number(request.headers.get('content-length') || 0) > MAX_BODY_BYTES) return json(413, { error: 'Tasarım görseli çok büyük' });
  const openaiKey = env.OPENAI_API_KEY || '';
  const geminiKey = env.GEMINI_API_KEY || '';
  if (!openaiKey && !geminiKey) return json(503, { error: 'Yapay zekâ servisi yapılandırılmadı' });

  const body = (await readJson(request)) || {};
  let image;
  try {
    image = parseImage(body.imageDataUrl);
  } catch (error) {
    return json(400, { error: error.message });
  }
  const designSummary = String(body.designSummary || '').replace(/[\r\n<>]/g, ' ').slice(0, 500);
  const prompt = [
    'Transform this 3D cake design into a photorealistic product photograph of a real, professionally handmade celebration cake.',
    'Preserve the exact cake shape, number of tiers, proportions, icing colors, decorations, topper, candles, fruit, flowers, drip details and any short cake inscription visible in the reference.',
    'Use realistic edible materials, subtle handmade imperfections, natural buttercream or fondant texture and accurate shadows.',
    'Place the cake centered on a simple elegant cake stand against a warm cream studio background, straight-on three-quarter product photography, soft natural light, premium bakery aesthetic.',
    'Do not add people, hands, packaging, logos, watermarks, extra text, extra decorations or extra cake tiers.',
    designSummary ? `Design notes: ${designSummary}` : ''
  ].filter(Boolean).join(' ');

  const store = jobStore(env, 'realistic-cake-jobs');
  const jobId = crypto.randomUUID();
  try {
    const startedAt = Date.now();
    let generated;
    if (openaiKey.startsWith('sk-')) generated = await generateWithOpenAI({ env, ...image, prompt });
    else if (geminiKey) generated = await generateWithGemini({ env, ...image, prompt });
    else throw new Error('Uygun görsel modeli bulunamadı');
    const ext = generated.mimeType.includes('png') ? 'png' : 'jpg';
    const imageUrl = await uploadToCloudinary(generated.image, generated.mimeType, `gercek-pasta.${ext}`, 'ai-designs', 'ai-tasarim');
    await store.set(jobId, { status: 'completed', imageUrl, completedAt: Date.now() });
    console.info('realistic-cake completed', { jobId, durationMs: Date.now() - startedAt });
  } catch (error) {
    console.error('realistic-cake:', jobId, error?.message || error);
    await store.set(jobId, {
      status: 'failed', error: 'Gerçek pasta görseli şu anda üretilemedi. Lütfen tekrar deneyin.', failedAt: Date.now()
    }).catch(() => {});
  }
  return json(202, { jobId });
}

export async function realisticCakeStatus(request, env) {
  if (request.method !== 'GET') return json(405, { error: 'Yalnızca GET desteklenir' });
  const jobId = new URL(request.url).searchParams.get('id') || '';
  if (!JOB_ID_RE.test(jobId)) return json(400, { error: 'Geçersiz iş kimliği' });
  try {
    return await jobStatus(jobStore(env, 'realistic-cake-jobs'), jobId,
      (job) => ({ status: 'completed', imageUrl: job.imageUrl }));
  } catch (error) {
    console.error('realistic-cake status:', error?.message || error);
    return json(500, { error: 'Görsel durumu alınamadı' });
  }
}
