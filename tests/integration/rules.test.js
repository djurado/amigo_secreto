// Reglas de Firestore (sección 9): desde el navegador no se puede leer nada, salvo el registro
// del sorteo propio.
import { initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, GoogleAuthProvider, signInWithCredential } from 'firebase/auth';
import { connectFirestoreEmulator, doc, getDoc, getFirestore, setDoc, terminate } from 'firebase/firestore';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AUTH_HOST, FIRESTORE_HOST, PROJECT_ID, clearFirestore, setupEnv } from './helpers.js';

setupEnv();
const { db: adminDb } = await import('../../server/firebase-admin.js');

const clients = [];

async function clientAs(email) {
  const app = initializeApp({ apiKey: 'fake-key', projectId: PROJECT_ID, authDomain: 'localhost' }, `cliente-${email}`);
  const auth = getAuth(app);
  connectAuthEmulator(auth, `http://${AUTH_HOST}`, { disableWarnings: true });
  const [host, port] = FIRESTORE_HOST.split(':');
  const db = getFirestore(app);
  connectFirestoreEmulator(db, host, Number(port));
  const credential = GoogleAuthProvider.credential(JSON.stringify({ sub: `sub-${email}`, email, email_verified: true }));
  const { user } = await signInWithCredential(auth, credential);
  clients.push(db);
  return { db, uid: user.uid };
}

let ana;
let beto;

beforeAll(async () => {
  await clearFirestore();
  ana = await clientAs('ana@gmail.com');
  beto = await clientAs('beto@gmail.com');
  await adminDb().doc('events/e1').set({ ownerUid: ana.uid, data: { ct: 'x' } });
  await adminDb().doc('familyResults/e1_f1').set({ eventId: 'e1' });
  await adminDb().doc('drawRuns/e1_r1').set({ eventId: 'e1', ownerUid: ana.uid, log: [] });
});

afterAll(async () => {
  await Promise.all(clients.map((db) => terminate(db)));
});

const denied = (promise) => expect(promise).rejects.toMatchObject({ code: 'permission-denied' });

describe('reglas de Firestore', () => {
  it('nadie lee sorteos ni resultados desde el navegador, ni siquiera el organizador', async () => {
    await denied(getDoc(doc(ana.db, 'events/e1')));
    await denied(getDoc(doc(ana.db, 'familyResults/e1_f1')));
  });

  it('nadie escribe desde el navegador', async () => {
    await denied(setDoc(doc(ana.db, 'events/nuevo'), { ownerUid: ana.uid }));
    await denied(setDoc(doc(ana.db, 'drawRuns/e1_r1'), { ownerUid: ana.uid }));
  });

  it('el organizador lee el registro de su sorteo; otro usuario no', async () => {
    const snap = await getDoc(doc(ana.db, 'drawRuns/e1_r1'));
    expect(snap.data().eventId).toBe('e1');
    await denied(getDoc(doc(beto.db, 'drawRuns/e1_r1')));
  });
});
