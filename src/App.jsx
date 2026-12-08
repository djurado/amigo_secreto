import { onAuthStateChanged, signOut } from 'firebase/auth';
import { useEffect, useState } from 'react';
import { route, useHash } from './router.js';
import { isGmail } from '../shared/validation.js';
import { Logo, WinterScene } from './components/Art.jsx';
import { auth, usingEmulators } from './firebase.js';
import EventEditor from './pages/EventEditor.jsx';
import FamilyView from './pages/FamilyView.jsx';
import Home from './pages/Home.jsx';
import Login from './pages/Login.jsx';

export default function App() {
  const [user, setUser] = useState(undefined);
  const [loginError, setLoginError] = useState('');
  const hash = useHash();

  useEffect(
    () =>
      onAuthStateChanged(auth, async (u) => {
        if (u && !isGmail(u.email)) {
          // RF-02: solo cuentas @gmail.com
          setLoginError(`Solo se permiten cuentas @gmail.com. Entraste con ${u.email}.`);
          await signOut(auth);
          return;
        }
        if (u) setLoginError('');
        setUser(u);
      }),
    [],
  );

  if (user === undefined) return <main className="center muted">Cargando…</main>;
  if (!user) return <Login error={loginError} />;

  const r = route(hash);
  return (
    <>
      <header className="topbar">
        <a className="brand" href="#/">
          <Logo />
          Amigo Secreto
        </a>
        <span className="user">
          {user.photoURL && <img src={user.photoURL} alt="" referrerPolicy="no-referrer" />}
          <span className="user-email">{user.email}</span>
          <button className="link light" onClick={() => signOut(auth)}>
            Salir
          </button>
        </span>
      </header>
      {usingEmulators && <div className="dev-banner">Modo desarrollo: emuladores locales de Firebase</div>}
      {r.page === 'home' && <WinterScene width={1200} className="band" />}
      <main className="container">
        {r.page === 'editor' && <EventEditor key={r.id} eventId={r.id} user={user} />}
        {r.page === 'family' && <FamilyView key={r.id} eventId={r.id} />}
        {r.page === 'home' && <Home user={user} />}
      </main>
      <Footer />
    </>
  );
}

function Footer() {
  // Versión en ejecución, con enlace al código exacto en GitHub (sección 8.1).
  const commit = __APP_COMMIT__;
  const href = commit ? `${__REPO_URL__}/commit/${commit}` : __REPO_URL__;
  return (
    <footer className="footer">
      Código abierto ·{' '}
      <a href={href} target="_blank" rel="noopener noreferrer">
        {commit ? `versión ${commit.slice(0, 7)}` : 'versión local'}
      </a>
    </footer>
  );
}
