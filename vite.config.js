import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Llave SOLO para desarrollo local con los emuladores. En producción la llave real está
// únicamente en las variables de entorno de Vercel (sección 8.1 de ESPECIFICACIONES.md).
const DEV_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString('base64');

/** En `npm run dev`, atiende /api con el mismo código que la función de Vercel. */
function apiDevServer() {
  return {
    name: 'amigo-secreto-api',
    apply: 'serve',
    configureServer(server) {
      process.env.APP_ENV ??= 'development';
      if (process.env.USE_EMULATORS !== 'false') {
        process.env.FIRESTORE_EMULATOR_HOST ??= '127.0.0.1:8080';
        process.env.FIREBASE_AUTH_EMULATOR_HOST ??= '127.0.0.1:9099';
        process.env.ENCRYPTION_KEY ??= DEV_ENCRYPTION_KEY;
      }
      const adapter = import(pathToFileURL(resolve('server/node-adapter.js')).href);
      server.middlewares.use('/api', async (req, res) => {
        const { handleNodeRequest } = await adapter;
        await handleNodeRequest(req, res);
      });
    },
  };
}

const commit = process.env.VERCEL_GIT_COMMIT_SHA ?? '';

export default defineConfig({
  plugins: [react(), apiDevServer()],
  define: {
    __APP_COMMIT__: JSON.stringify(commit),
    __REPO_URL__: JSON.stringify('https://github.com/djurado/amigo_secreto'),
  },
});
