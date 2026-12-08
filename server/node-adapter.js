// Adaptador HTTP de Node (Vercel y servidor de desarrollo de Vite) → handleApi.
import { handleApi } from './app.js';

const MAX_BODY = 2 * 1024 * 1024;

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY) {
        reject(Object.assign(new Error('too large'), { tooLarge: true }));
        req.destroy();
      } else chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function send(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body ?? {}));
}

export async function handleNodeRequest(req, res) {
  const url = new URL(req.originalUrl ?? req.url, 'http://localhost');
  // En Vercel, la regla de vercel.json pasa la ruta original en ?__path=…
  const rewritten = url.searchParams.get('__path');
  const path = rewritten !== null ? `/${rewritten}` : url.pathname.replace(/^\/api/, '') || '/';

  let body = req.body;
  if (body === undefined && !['GET', 'HEAD', 'DELETE'].includes(req.method)) {
    try {
      const raw = await readBody(req);
      body = raw ? JSON.parse(raw) : undefined;
    } catch (err) {
      return send(res, err.tooLarge ? 413 : 400, { error: err.tooLarge ? 'La solicitud es demasiado grande.' : 'La solicitud no es JSON válido.' });
    }
  } else if (typeof body === 'string' && body) {
    try {
      body = JSON.parse(body);
    } catch {
      return send(res, 400, { error: 'La solicitud no es JSON válido.' });
    }
  }

  const result = await handleApi({ method: req.method, path, headers: req.headers, body });
  send(res, result.status, result.body);
}
