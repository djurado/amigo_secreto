// Avance del sorteo (RF-33, sección 7.6): paso en curso y, si tarda más de 5 segundos,
// el registro completo en vivo y si se está reintentando.
import { doc, onSnapshot } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { LIMITS } from '../../shared/limits.js';
import { db } from '../firestore.js';
import { GiftBox, Icon } from './Art.jsx';
import { RunLog, RunStatus } from './RunLog.jsx';

export default function DrawProgress({ eventId, requestId, result, error, onClose }) {
  const [run, setRun] = useState(null);
  const [elapsed, setElapsed] = useState(0);
  const [showLog, setShowLog] = useState(false);
  const finished = Boolean(result || error);

  useEffect(
    () =>
      onSnapshot(
        doc(db, 'drawRuns', `${eventId}_${requestId}`),
        (snap) => setRun(snap.exists() ? snap.data() : null),
        () => {}, // si no se puede leer el registro, igual llega el resultado final
      ),
    [eventId, requestId],
  );

  useEffect(() => {
    if (finished) return undefined;
    const start = Date.now();
    const timer = setInterval(() => setElapsed(Date.now() - start), 250);
    return () => clearInterval(timer);
  }, [finished]);

  const slow = elapsed > LIMITS.slowDrawMs;
  const retrying = run?.status === 'reintentando';
  const current = run?.log?.at(-1)?.message ?? 'Iniciando el sorteo…';
  const log = run?.log ?? [];

  return (
    <section className={`card draw-progress ${error ? 'failed' : result ? 'done' : ''}`} aria-live="polite">
      {!finished && (
        <>
          <div className="row">
            <span className="spinner" aria-hidden="true" />
            <strong>{current}</strong>
          </div>
          {retrying && (
            <p className="retry">
              <Icon name="alert" />
              Reintentando (intento {run.attempt} de {run.maxAttempts})
            </p>
          )}
          {slow && <p className="muted">Está tardando más de lo normal ({Math.round(elapsed / 1000)} s). Este es el detalle de lo que está pasando:</p>}
          {(slow || retrying) && <RunLog log={log} />}
        </>
      )}

      {result && (
        <>
          <div className="done-head">
            <GiftBox open className="small" />
            <h2>Sorteo #{result.drawNumber} realizado</h2>
          </div>
          <p>Todos recibieron un correo y ya pueden ver a quién le regalan.</p>
        </>
      )}

      {error && (
        <>
          <h2>No se pudo realizar el sorteo</h2>
          <p className="error">{error.message}</p>
          {error.details?.length > 0 && (
            <ul className="error">
              {error.details.map((d) => (
                <li key={d}>{d}</li>
              ))}
            </ul>
          )}
        </>
      )}

      {finished && (
        <div className="row space">
          {log.length > 0 && (
            <button className="link" onClick={() => setShowLog((v) => !v)}>
              {showLog ? 'Ocultar detalles' : 'Ver detalles'}
            </button>
          )}
          <button className="secondary" onClick={onClose}>
            Cerrar
          </button>
        </div>
      )}
      {finished && showLog && (
        <>
          {run && (
            <p className="small">
              Estado: <RunStatus status={run.status} />
            </p>
          )}
          <RunLog log={log} />
        </>
      )}
    </section>
  );
}
