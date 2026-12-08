// Navegación mínima por hash: #/, #/sorteo/:id y #/sorteo/:id/administrar.
import { useEffect, useState } from 'react';

export const navigate = (hash) => {
  window.location.hash = hash;
  window.scrollTo(0, 0);
};

export function useHash() {
  const [hash, setHash] = useState(window.location.hash);
  useEffect(() => {
    const onChange = () => setHash(window.location.hash);
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return hash;
}

export function route(hash) {
  let m = /^#\/sorteo\/([\w-]+)\/administrar$/.exec(hash);
  if (m) return { page: 'editor', id: m[1] };
  m = /^#\/sorteo\/([\w-]+)$/.exec(hash);
  if (m) return { page: 'family', id: m[1] };
  return { page: 'home' };
}
