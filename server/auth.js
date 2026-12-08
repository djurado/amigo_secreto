// Verifica el comprobante firmado de Google (sección 7.5) y exige una cuenta @gmail.com verificada.
import { isGmail, normalizeEmail } from '../shared/validation.js';
import { HttpError } from './errors.js';
import { adminAuth } from './firebase-admin.js';

export async function authenticate(headers) {
  const header = headers.authorization ?? headers.Authorization ?? '';
  if (!header.startsWith('Bearer ')) throw new HttpError(401, 'Inicia sesión para continuar.');

  let token;
  try {
    token = await adminAuth().verifyIdToken(header.slice(7));
  } catch (err) {
    if (err instanceof HttpError) throw err;
    throw new HttpError(401, 'Tu sesión expiró. Vuelve a iniciar sesión.');
  }
  if (!token.email || token.email_verified !== true) throw new HttpError(403, 'Tu correo de Google no está verificado.');
  if (!isGmail(token.email)) throw new HttpError(403, 'Solo se permiten cuentas @gmail.com.');

  return {
    uid: token.uid,
    email: normalizeEmail(token.email),
    rawEmail: token.email,
    name: token.name || token.email.split('@')[0],
  };
}
