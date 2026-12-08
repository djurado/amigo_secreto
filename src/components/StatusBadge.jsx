export default function StatusBadge({ status, isOwner }) {
  if (status === 'sin_sortear') return <span className="badge">Sin sortear</span>;
  if (status === 'volver_a_sortear' && isOwner) return <span className="badge warn">Volver a sortear</span>;
  return <span className="badge ok">Sorteado</span>;
}
