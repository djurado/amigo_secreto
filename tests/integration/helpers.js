// Utilidades para las pruebas de integración contra los emuladores de Firebase.
export const PROJECT_ID = 'amigo-secreto-8b18e';
export const AUTH_HOST = process.env.FIREBASE_AUTH_EMULATOR_HOST ?? '127.0.0.1:9099';
export const FIRESTORE_HOST = process.env.FIRESTORE_EMULATOR_HOST ?? '127.0.0.1:8080';

export function setupEnv() {
  process.env.APP_ENV = 'test';
  process.env.MAIL_MODE = 'memory';
  process.env.ENCRYPTION_KEY = Buffer.alloc(32, 9).toString('base64');
  process.env.FIREBASE_AUTH_EMULATOR_HOST = AUTH_HOST;
  process.env.FIRESTORE_EMULATOR_HOST = FIRESTORE_HOST;
  process.env.APP_URL = 'http://localhost:5173';
}

/** Inicia sesión "con Google" en el emulador y devuelve el comprobante firmado (ID token). */
export async function googleToken(email, name = email.split('@')[0]) {
  const idToken = JSON.stringify({ sub: `sub-${email}`, email, email_verified: true, name });
  const res = await fetch(`http://${AUTH_HOST}/identitytoolkit.googleapis.com/v1/accounts:signInWithIdp?key=fake-key`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      postBody: `id_token=${encodeURIComponent(idToken)}&providerId=google.com`,
      requestUri: 'http://localhost',
      returnSecureToken: true,
    }),
  });
  const json = await res.json();
  if (!json.idToken) throw new Error(`No se pudo iniciar sesión en el emulador: ${JSON.stringify(json)}`);
  return json.idToken;
}

export async function clearFirestore() {
  await fetch(`http://${FIRESTORE_HOST}/emulator/v1/projects/${PROJECT_ID}/databases/(default)/documents`, { method: 'DELETE' });
}

/** Cliente de la API que llama directamente al enrutador del servidor. */
export function apiClient(handleApi, token) {
  const call = (method) => async (path, body) => {
    const res = await handleApi({ method, path, headers: { authorization: `Bearer ${token}`, host: 'localhost:5173' }, body });
    return res;
  };
  return { get: call('GET'), post: call('POST'), put: call('PUT'), patch: call('PATCH'), del: call('DELETE') };
}
