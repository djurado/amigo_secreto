// Firestore en el navegador solo se usa para ver en vivo el registro del sorteo (sección 7.6).
// Está en un módulo aparte para que se descargue únicamente cuando el organizador sortea.
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore';
import { app, usingEmulators } from './firebase.js';

export const db = getFirestore(app);
if (usingEmulators) connectFirestoreEmulator(db, '127.0.0.1', 8080);
