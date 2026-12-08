import { TERMS } from '../../shared/modes.js';

export default function StatusBadge({ status, isOwner, pendingFamilies = 0, mode }) {
  if (status === 'sin_sortear') {
    if (isOwner && pendingFamilies > 0) {
      const t = TERMS[mode] ?? TERMS.familias;
      return <span className="badge warn">Esperando {pendingFamilies === 1 ? `1 ${t.one}` : `${pendingFamilies} ${t.many}`}</span>;
    }
    return <span className="badge">Sin sortear</span>;
  }
  if (status === 'volver_a_sortear' && isOwner) return <span className="badge warn">Volver a sortear</span>;
  return <span className="badge ok">Sorteado</span>;
}
