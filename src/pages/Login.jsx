import { signInWithPopup, signInWithRedirect } from 'firebase/auth';
import { useState } from 'react';
import { WinterScene } from '../components/Art.jsx';
import { auth, googleProvider } from '../firebase.js';

export default function Login({ error: externalError }) {
  const [error, setError] = useState('');

  const login = async () => {
    setError('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (e) {
      if (e.code === 'auth/popup-blocked') return signInWithRedirect(auth, googleProvider);
      if (e.code !== 'auth/popup-closed-by-user' && e.code !== 'auth/cancelled-popup-request') {
        setError('No se pudo iniciar sesión. Intenta de nuevo.');
      }
    }
  };

  return (
    <main className="login-page">
      <WinterScene width={800} snowing />
      <div className="card login">
        <h1>Amigo Secreto en familia</h1>
        <p className="muted">
          Organiza el intercambio de regalos entre familias o entre personas. Cada uno ve, en privado, solo a quién le
          regala.
        </p>
        <button className="secondary google" onClick={login}>
          <svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true">
            <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
            <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
            <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
            <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
          </svg>
          Ingresar con Google
        </button>
        <p className="small muted">Solo cuentas @gmail.com. La aplicación nunca ve tu contraseña.</p>
        {(error || externalError) && <p className="error">{error || externalError}</p>}
      </div>
    </main>
  );
}
