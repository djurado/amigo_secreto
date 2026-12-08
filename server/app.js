// Enrutador de la API, independiente de la plataforma (Vercel en producción, Vite en desarrollo).
import { authenticate } from './auth.js';
import { appUrl } from './env.js';
import { HttpError } from './errors.js';
import * as h from './handlers.js';

const routes = [
  ['GET', '/sorteos', (c) => h.listEvents(c.user)],
  ['POST', '/sorteos', (c) => h.createEvent(c.user, c.body, c.appUrl)],
  ['GET', '/sorteos/:id', (c) => h.getEvent(c.user, c.params.id)],
  ['PUT', '/sorteos/:id', (c) => h.updateEvent(c.user, c.params.id, c.body, c.appUrl)],
  ['DELETE', '/sorteos/:id', (c) => h.deleteEvent(c.user, c.params.id)],
  ['POST', '/sorteos/:id/familias/:family/reenviar-invitacion', (c) => h.resendInvitation(c.user, c.params.id, c.params.family, c.appUrl)],
  ['POST', '/sorteos/:id/sortear', (c) => h.draw(c.user, c.params.id, c.body, c.appUrl)],
  ['GET', '/sorteos/:id/mi-familia', (c) => h.myFamily(c.user, c.params.id)],
  ['PATCH', '/sorteos/:id/mi-familia', (c) => h.renameMembers(c.user, c.params.id, c.body)],
  ['GET', '/sorteos/:id/deseos/:member', (c) => h.getWishes(c.user, c.params.id, c.params.member)],
  ['POST', '/sorteos/:id/deseos/:member/pedir-sugerencias', (c) => h.requestSuggestions(c.user, c.params.id, c.params.member, c.appUrl)],
  ['GET', '/sorteos/:id/deseos/:member/:item/foto', (c) => h.getWishPhoto(c.user, c.params.id, c.params.member, c.params.item)],
  ['PUT', '/sorteos/:id/deseos/:member/:item', (c) => h.saveWish(c.user, c.params.id, c.params.member, c.params.item, c.body)],
  ['DELETE', '/sorteos/:id/deseos/:member/:item', (c) => h.deleteWish(c.user, c.params.id, c.params.member, c.params.item)],
].map(([method, pattern, handler]) => {
  const keys = [];
  const regex = new RegExp(
    `^${pattern.replace(/:(\w+)/g, (_, key) => {
      keys.push(key);
      return '([^/]+)';
    })}/?$`,
  );
  return { method, regex, keys, handler };
});

/**
 * @param {{method: string, path: string, headers: object, body?: any}} request
 * @returns {Promise<{status: number, body: any}>}
 */
export async function handleApi({ method, path, headers = {}, body }) {
  try {
    let methodMismatch = false;
    for (const route of routes) {
      const match = route.regex.exec(path);
      if (!match) continue;
      if (route.method !== method) {
        methodMismatch = true;
        continue;
      }
      const params = Object.fromEntries(route.keys.map((k, i) => [k, decodeURIComponent(match[i + 1])]));
      const user = await authenticate(headers);
      const result = await route.handler({ user, params, body, appUrl: appUrl(headers) });
      return { status: 200, body: result };
    }
    throw new HttpError(methodMismatch ? 405 : 404, 'Ruta no encontrada.');
  } catch (err) {
    if (err instanceof HttpError) {
      return { status: err.status, body: { error: err.message, details: err.details } };
    }
    // Nunca se registran datos de los sorteos: solo el tipo de error y su origen.
    console.error('[api] error inesperado:', err?.name, err?.code ?? '', err?.stack?.split('\n').slice(0, 4).join(' | '));
    return { status: 500, body: { error: 'Ocurrió un error inesperado. Intenta de nuevo.' } };
  }
}
