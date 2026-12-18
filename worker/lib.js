// Ortak yardımcılar: JSON yanıtı, yönetici oturumu, iş durumu deposu (Cloudflare KV).
import { Buffer } from 'node:buffer';
import { createHmac, timingSafeEqual } from 'node:crypto';

export const JOB_ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
export const CLOUD_NAME = 'do7gjdvb0';
export const UPLOAD_PRESET = 'folder';
export const IMAGE_URL_RE = /^https:\/\/res\.cloudinary\.com\/do7gjdvb0\/image\/upload\//;

const jsonHeaders = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff'
};

export function json(status, body) {
  return new Response(JSON.stringify(body), { status, headers: jsonHeaders });
}

export function safeEqual(left, right) {
  const a = Buffer.from(String(left || ''), 'utf8');
  const b = Buffer.from(String(right || ''), 'utf8');
  return a.length === b.length && timingSafeEqual(a, b);
}

export function sameOrigin(request) {
  const origin = request.headers.get('origin');
  if (!origin) return false;
  try {
    return new URL(origin).host === new URL(request.url).host;
  } catch (_) {
    return false;
  }
}

function signToken(payload, secret) {
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = createHmac('sha256', secret).update(encoded).digest('base64url');
  return `${encoded}.${signature}`;
}

export function createAdminToken(env) {
  const now = Math.floor(Date.now() / 1000);
  return signToken({ role: 'admin', iat: now, exp: now + 8 * 60 * 60 }, env.ADMIN_SESSION_SECRET);
}

function verifyAdminToken(token, env) {
  const secret = env.ADMIN_SESSION_SECRET;
  if (!secret || typeof token !== 'string') return false;
  const [encoded, signature, extra] = token.split('.');
  if (!encoded || !signature || extra) return false;
  const expected = createHmac('sha256', secret).update(encoded).digest('base64url');
  if (!safeEqual(signature, expected)) return false;
  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    return payload.role === 'admin' && Number(payload.exp) > Math.floor(Date.now() / 1000);
  } catch (_) {
    return false;
  }
}

// Yetkisizse hata yanıtı, yetkiliyse null döner.
export function requireAdmin(request, env) {
  if (!sameOrigin(request)) return json(403, { error: 'Geçersiz istek kaynağı' });
  const authorization = request.headers.get('authorization') || '';
  const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
  return verifyAdminToken(token, env) ? null : json(401, { error: 'Oturum geçersiz veya süresi dolmuş' });
}

// Netlify Blobs yerine Cloudflare KV. Kayıtlar 1 gün sonra kendiliğinden silinir.
export function jobStore(env, name) {
  const prefix = `${name}:`;
  return {
    get: (id) => env.JOBS.get(prefix + id, 'json'),
    set: (id, value) => env.JOBS.put(prefix + id, JSON.stringify(value), { expirationTtl: 86400 }),
    delete: (id) => env.JOBS.delete(prefix + id)
  };
}

// İşin durumunu döndüren ortak cevap. Kayıt henüz görünmüyorsa (KV gecikmesi) "processing" der.
export async function jobStatus(store, jobId, completedBody) {
  const job = await store.get(jobId);
  if (!job) return json(200, { status: 'processing' });
  if (job.status === 'completed') return json(200, completedBody(job));
  if (job.status === 'failed') return json(200, { status: 'failed', error: job.error });
  return json(200, { status: 'processing' });
}

export async function uploadToCloudinary(base64, mimeType, filename, folder, tags) {
  const form = new FormData();
  form.append('file', new Blob([Buffer.from(base64, 'base64')], { type: mimeType }), filename);
  form.append('upload_preset', UPLOAD_PRESET);
  form.append('folder', folder);
  form.append('tags', tags);
  const uploaded = await fetch(`https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`, {
    method: 'POST', body: form, signal: AbortSignal.timeout(40_000)
  });
  const cloud = await uploaded.json();
  if (!uploaded.ok || !cloud.secure_url) throw new Error(`Cloudinary:${uploaded.status}:${cloud?.error?.message || 'no_url'}`);
  return cloud.secure_url;
}

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
