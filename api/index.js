// Función de Vercel: todas las rutas /api/* llegan aquí (ver vercel.json).
import { handleNodeRequest } from '../server/node-adapter.js';

export default function handler(req, res) {
  return handleNodeRequest(req, res);
}
