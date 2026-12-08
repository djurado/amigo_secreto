import { formatTime } from '../format.js';

export function RunStatus({ status }) {
  const labels = { en_curso: 'en curso', reintentando: 'reintentando', completado: 'completado', error: 'con error' };
  return <span className={`run-status ${status}`}>{labels[status] ?? status}</span>;
}

export function RunLog({ log }) {
  return (
    <ol className="run-log">
      {log.map((entry, i) => (
        <li key={i} className={entry.level}>
          <time>{formatTime(entry.at)}</time> {entry.message}
        </li>
      ))}
    </ol>
  );
}
