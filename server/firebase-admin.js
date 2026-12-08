// Acceso a Firebase con la credencial de servicio. Esta credencial no pasa por las reglas de
// Firestore: por eso el servidor es el único que lee y escribe los datos (sección 9).
import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { HttpError } from './errors.js';

export const PROJECT_ID = process.env.FIREBASE_PROJECT_ID ?? 'amigo-secreto-8b18e';

function app() {
  const existing = getApps()[0];
  if (existing) return existing;
  const serviceAccount = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (serviceAccount) {
    return initializeApp({ credential: cert(JSON.parse(serviceAccount)), projectId: PROJECT_ID });
  }
  if (process.env.FIRESTORE_EMULATOR_HOST) return initializeApp({ projectId: PROJECT_ID });
  throw new HttpError(500, 'El servidor no está configurado: falta la credencial de Firebase.');
}

export const db = () => getFirestore(app());
export const adminAuth = () => getAuth(app());
