import { initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, GoogleAuthProvider } from 'firebase/auth';
import { firebaseConfig } from './firebaseConfig.js';

export const usingEmulators = import.meta.env.DEV && import.meta.env.VITE_USE_EMULATORS !== 'false';

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);

if (usingEmulators) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
}

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });
