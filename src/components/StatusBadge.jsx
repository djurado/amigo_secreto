export default function StatusBadge({ status, isOwner, pendingFamilies = 0 }) {
  if (status === 'sin_sortear') {
    if (isOwner && pendingFamilies > 0) {
      return <span className="badge warn">Esperando {pendingFamilies === 1 ? '1 familia' : `${pendingFamilies} familias`}</span>;
    }
    return <span className="badge">Sin sortear</span>;
  }
  if (status === 'volver_a_sortear' && isOwner) return <span className="badge warn">Volver a sortear</span>;
  return <span className="badge ok">Sorteado</span>;
}
