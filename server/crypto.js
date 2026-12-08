// Cifrado de la sección 7.2 de ESPECIFICACIONES.md.
//
// - AES-256-GCM con una llave distinta por contexto (sorteo, familia, deseo), derivada con HKDF
//   de la llave maestra ENCRYPTION_KEY, que solo existe en las variables de entorno del servidor.
// - El contexto también va como dato autenticado (AAD): un texto cifrado copiado a otro lugar,
//   o alterado, no se puede descifrar.
// - Los correos se buscan por su "huella" HMAC-SHA-256, que no permite recuperar el correo.
import { createCipheriv, createDecipheriv, createHmac, hkdfSync, randomBytes } from 'node:crypto';
import { HttpError } from './errors.js';

export const KEY_VERSION = 1;
const SALT = Buffer.from('amigo-secreto/v1');

let masterKey = null;

function getMasterKey() {
  if (masterKey) return masterKey;
  const raw = process.env.ENCRYPTION_KEY;
  if (!raw) throw new HttpError(500, 'El servidor no está configurado: falta la llave de cifrado.');
  const key = Buffer.from(raw, 'base64');
  if (key.length !== 32) throw new HttpError(500, 'El servidor no está configurado: la llave de cifrado debe tener 32 bytes.');
  masterKey = key;
  return key;
}

/** Solo para pruebas: olvida la llave en memoria para volver a leer ENCRYPTION_KEY. */
export function resetKeyCache() {
  masterKey = null;
}

const derive = (purpose, context) => Buffer.from(hkdfSync('sha256', getMasterKey(), SALT, `${purpose}:${context}`, 32));

/** Cifra un valor JSON. `context` identifica dónde se guarda, p. ej. "event:abc". */
export function encryptJSON(value, context) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', derive('enc', context), iv);
  cipher.setAAD(Buffer.from(context));
  const ct = Buffer.concat([cipher.update(JSON.stringify(value), 'utf8'), cipher.final()]);
  return {
    v: KEY_VERSION,
    iv: iv.toString('base64'),
    tag: cipher.getAuthTag().toString('base64'),
    ct: ct.toString('base64'),
  };
}

export function decryptJSON(blob, context) {
  if (!blob || blob.v !== KEY_VERSION) throw new HttpError(500, 'Dato cifrado con una versión de llave desconocida.');
  try {
    const decipher = createDecipheriv('aes-256-gcm', derive('enc', context), Buffer.from(blob.iv, 'base64'));
    decipher.setAAD(Buffer.from(context));
    decipher.setAuthTag(Buffer.from(blob.tag, 'base64'));
    const pt = Buffer.concat([decipher.update(Buffer.from(blob.ct, 'base64')), decipher.final()]);
    return JSON.parse(pt.toString('utf8'));
  } catch {
    // No se incluye el contenido en el error: solo que el sello de integridad no coincide.
    throw new HttpError(500, 'Un dato cifrado no pasó la verificación de integridad.');
  }
}

/** Huella de un correo ya normalizado, para buscarlo sin guardarlo en claro. */
export const emailHash = (normalizedEmail) =>
  createHmac('sha256', derive('hmac', 'email')).update(normalizedEmail).digest('base64url');
