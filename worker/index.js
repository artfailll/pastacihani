// Cloudflare Worker giriş noktası.
// /api/* ve eski /.netlify/functions/* adresleri buraya gelir; geri kalan her şey statik dosyadır.
import { json } from './lib.js';
import {
  adminAuth, aiCaption, instagramArtwork, instagramArtworkStatus,
  instagramPost, instagramPostStatus, realisticCake, realisticCakeStatus
} from './handlers.js';

// Her uç nokta için kullanılan hız sınırı (wrangler.jsonc → ratelimits).
const routes = {
  'admin-auth': { handler: adminAuth, limit: 'RL_AUTH' },
  'ai-caption': { handler: aiCaption, limit: 'RL_JOB' },
  'instagram-artwork': { handler: instagramArtwork, limit: 'RL_JOB' },
  'instagram-artwork-status': { handler: instagramArtworkStatus, limit: 'RL_STATUS' },
  'instagram-post': { handler: instagramPost, limit: 'RL_HEAVY' },
  'instagram-post-status': { handler: instagramPostStatus, limit: 'RL_STATUS' },
  'realistic-cake': { handler: realisticCake, limit: 'RL_HEAVY' },
  'realistic-cake-status': { handler: realisticCakeStatus, limit: 'RL_STATUS' }
};

function routeName(pathname) {
  if (pathname.startsWith('/api/')) return pathname.slice('/api/'.length);
  if (pathname.startsWith('/.netlify/functions/')) return pathname.slice('/.netlify/functions/'.length);
  return null;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const name = routeName(url.pathname);
    const route = name && Object.hasOwn(routes, name) ? routes[name] : null;
    if (!route) return env.ASSETS.fetch(request);

    const limiter = env[route.limit];
    if (limiter) {
      const ip = request.headers.get('cf-connecting-ip') || 'unknown';
      const { success } = await limiter.limit({ key: `${name}:${ip}` });
      if (!success) return json(429, { error: 'Çok fazla istek. Lütfen biraz bekleyin.' });
    }

    try {
      return await route.handler(request, env);
    } catch (error) {
      console.error(name, error?.message || error);
      return json(500, { error: 'Beklenmeyen bir hata oluştu' });
    }
  }
};
