// Entorno de ejecución. En producción (Vercel) no hay valores por defecto para los secretos.
export const appEnv = () => process.env.APP_ENV ?? 'production';
export const isDev = () => appEnv() === 'development' || appEnv() === 'test';

export function appUrl(headers = {}) {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, '');
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  const host = headers['x-forwarded-host'] ?? headers.host;
  return host ? `${isDev() ? 'http' : 'https'}://${host}` : 'http://localhost:5173';
}
