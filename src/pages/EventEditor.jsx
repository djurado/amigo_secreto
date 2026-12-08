import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { LIMITS } from '../../shared/limits.js';
import { countMembers, normalizeEmail, validateForDraw, validateForSave } from '../../shared/validation.js';
import { api } from '../api.js';
import { RunLog, RunStatus } from '../components/RunLog.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { formatDateTime, newId } from '../format.js';
import { navigate } from '../router.js';

const DrawProgress = lazy(() => import('../components/DrawProgress.jsx'));

const editable = (e) => ({
  name: e.name ?? '',
  date: e.date ?? '',
  place: e.place ?? '',
  budgetUsd: e.budgetUsd ?? '',
  families: e.families ?? [],
});
const toPayload = (draft) => ({ ...draft, budgetUsd: draft.budgetUsd === '' ? null : Number(draft.budgetUsd) });

export default function EventEditor({ eventId, user }) {
  const [event, setEvent] = useState(null);
  const [draft, setDraft] = useState(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);
  const [drawState, setDrawState] = useState(null);

  const load = useCallback(async () => {
    try {
      const data = await api.get(`/sorteos/${eventId}`);
      setEvent(data);
      setDraft(editable(data));
      return data;
    } catch (e) {
      setError(e.message);
    }
  }, [eventId]);
  useEffect(() => {
    load();
  }, [load]);

  const payload = useMemo(() => draft && toPayload(draft), [draft]);
  const ownerEmail = event?.ownerEmail;
  const saveErrors = useMemo(() => (payload ? validateForSave(payload, ownerEmail) : []), [payload, ownerEmail]);
  const drawErrors = useMemo(() => (payload ? validateForDraw(payload, ownerEmail) : []), [payload, ownerEmail]);
  const dirty = useMemo(() => event && JSON.stringify(payload) !== JSON.stringify(toPayload(editable(event))), [event, payload]);

  if (error && !event) return <p className="error">{error}</p>;
  if (!event || !draft) return <p className="muted">Cargando…</p>;

  const total = countMembers(draft.families);
  const atLimit = total >= LIMITS.maxMembers;
  const update = (changes) => setDraft((d) => ({ ...d, ...changes }));
  const updateFamily = (familyId, fn) => update({ families: draft.families.map((f) => (f.id === familyId ? fn(f) : f)) });
  const isOwnFamily = (f) => f.guardianEmails.some((e) => normalizeEmail(e) === normalizeEmail(ownerEmail));

  const save = async () => {
    setBusy(true);
    setMessage(null);
    try {
      const data = await api.put(`/sorteos/${eventId}`, { ...toPayload(draft), version: event.version });
      setEvent(data);
      setDraft(editable(data));
      const notified = data.notified ? ` Se avisó por correo a ${data.notified} responsable(s) nuevo(s).` : '';
      setMessage({ type: 'ok', text: `Cambios guardados.${notified}` });
      return true;
    } catch (e) {
      setMessage({ type: 'error', text: [e.message, ...(e.details ?? [])].join('\n') });
      return false;
    } finally {
      setBusy(false);
    }
  };

  const startDraw = async () => {
    const again = event.drawCount > 0;
    if (again && !confirm(`Ya se realizó el sorteo #${event.drawCount}. Si sorteas de nuevo, todas las asignaciones cambiarán y todas las familias recibirán un correo. ¿Continuar?`)) return;
    if (dirty && !(await save())) return;
    setMessage(null);
    const requestId = newId();
    setDrawState({ requestId });
    try {
      const result = await api.post(`/sorteos/${eventId}/sortear`, { requestId });
      setDrawState((s) => ({ ...s, result }));
    } catch (e) {
      setDrawState((s) => ({ ...s, error: e }));
    }
    await load();
  };

  const remove = async () => {
    if (!confirm(`¿Eliminar el sorteo "${event.name}"? Se borrarán las asignaciones, listas de deseos y fotos de todas las familias. No se puede deshacer.`)) return;
    setBusy(true);
    try {
      await api.del(`/sorteos/${eventId}`);
      navigate('#/');
    } catch (e) {
      setMessage({ type: 'error', text: e.message });
      setBusy(false);
    }
  };

  const addFamily = () =>
    update({ families: [...draft.families, { id: newId(), name: '', guardianEmails: [''], members: [{ id: newId(), name: '' }] }] });

  const removeFamily = (family) => {
    if (isOwnFamily(family)) return alert('No puedes eliminar tu propia familia: eres el organizador.');
    if (!confirm(`¿Eliminar la familia "${family.name || 'sin nombre'}" y sus integrantes?`)) return;
    update({ families: draft.families.filter((f) => f.id !== family.id) });
  };

  const appUrl = window.location.origin;

  return (
    <div className="stack">
      <div className="row space">
        <a href="#/">← Mis sorteos</a>
        <StatusBadge status={event.status} isOwner />
      </div>

      <section className="card stack">
        <h1>Administrar sorteo</h1>
        <div className="grid-2">
          <label>
            Nombre *
            <input value={draft.name} onChange={(e) => update({ name: e.target.value })} maxLength={LIMITS.eventNameMax} />
          </label>
          <label>
            Fecha de la reunión
            <input type="date" value={draft.date} onChange={(e) => update({ date: e.target.value })} />
          </label>
          <label>
            Lugar
            <input value={draft.place} onChange={(e) => update({ place: e.target.value })} maxLength={LIMITS.placeMax} />
          </label>
          <label>
            Presupuesto por regalo (USD)
            <input type="number" min="0" step="0.01" inputMode="decimal" value={draft.budgetUsd} onChange={(e) => update({ budgetUsd: e.target.value })} />
          </label>
        </div>
      </section>

      <section className="stack">
        <div className="row space">
          <h2>
            Familias <span className="muted small">({draft.families.length} familias · {total} de {LIMITS.maxMembers} integrantes)</span>
          </h2>
          <button className="secondary" onClick={addFamily} disabled={atLimit}>
            ＋ Agregar familia
          </button>
        </div>
        {atLimit && <p className="warn-box card">Se alcanzó el máximo de {LIMITS.maxMembers} integrantes por sorteo.</p>}
        <div className="families">
          {draft.families.map((family) => (
            <FamilyCard
              key={family.id}
              family={family}
              own={isOwnFamily(family)}
              atLimit={atLimit}
              onChange={(fn) => updateFamily(family.id, fn)}
              onRemove={() => removeFamily(family)}
            />
          ))}
        </div>
      </section>

      {drawErrors.length > 0 && (
        <div className="card errors">
          <strong>{saveErrors.length ? 'Corrige esto para poder guardar:' : 'Para poder sortear falta:'}</strong>
          <ul>
            {drawErrors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </div>
      )}

      {event.status === 'volver_a_sortear' && !dirty && (
        <p className="card warn-box">
          Agregaste o quitaste integrantes después del sorteo. Las familias siguen viendo el sorteo anterior hasta que vuelvas a sortear.
        </p>
      )}

      {message && <p className={message.type === 'ok' ? 'success' : 'error'}>{message.text}</p>}

      <div className="row actions sticky-actions">
        <button className="secondary" onClick={save} disabled={busy || !dirty || saveErrors.length > 0}>
          Guardar cambios
        </button>
        <button className="primary" onClick={startDraw} disabled={busy || drawErrors.length > 0 || event.drawInProgress || (drawState && !drawState.result && !drawState.error)}>
          {event.drawInProgress ? 'Sorteo en curso…' : event.drawCount > 0 ? '🔄 Volver a sortear' : '🎲 Realizar sorteo'}
        </button>
      </div>

      {drawState && (
        <Suspense fallback={<p className="card muted">Iniciando el sorteo…</p>}>
          <DrawProgress eventId={eventId} {...drawState} onClose={() => setDrawState(null)} />
        </Suspense>
      )}

      <section className="card stack">
        <h2>Comparte la aplicación</h2>
        <p>
          Cada responsable recibe un correo cuando lo agregas y cuando se hace el sorteo. También puedes enviar el enlace por WhatsApp:
        </p>
        <div className="row">
          <code className="share">{appUrl}</code>
          <button className="secondary" onClick={() => navigator.clipboard.writeText(appUrl).then(() => setMessage({ type: 'ok', text: 'Enlace copiado.' }))}>
            Copiar enlace
          </button>
        </div>
        <p className="small muted">
          Como organizador no ves las asignaciones de otras familias. Las de tu familia están en{' '}
          <a href={`#/sorteo/${eventId}`}>Ver mi familia</a>.
        </p>
      </section>

      {event.runs.length > 0 && (
        <section className="card stack">
          <h2>Registro de sorteos</h2>
          {event.runs.map((run) => (
            <details key={run.requestId}>
              <summary>
                Sorteo #{run.drawNumber} · {formatDateTime(run.startedAt)} · <RunStatus status={run.status} />
              </summary>
              <RunLog log={run.log} />
            </details>
          ))}
        </section>
      )}

      <div className="row">
        <button className="link danger" onClick={remove} disabled={busy}>
          Eliminar sorteo
        </button>
      </div>
    </div>
  );
}

function FamilyCard({ family, own, atLimit, onChange, onRemove }) {
  const setGuardian = (i, value) => onChange((f) => ({ ...f, guardianEmails: f.guardianEmails.map((e, j) => (j === i ? value : e)) }));
  const removeGuardian = (i) => onChange((f) => ({ ...f, guardianEmails: f.guardianEmails.filter((_, j) => j !== i) }));
  const setMember = (id, name) => onChange((f) => ({ ...f, members: f.members.map((m) => (m.id === id ? { ...m, name } : m)) }));
  const removeMember = (id) => onChange((f) => ({ ...f, members: f.members.filter((m) => m.id !== id) }));
  const addMember = () => onChange((f) => ({ ...f, members: [...f.members, { id: newId(), name: '' }] }));

  return (
    <div className={`card family ${own ? 'own' : ''}`}>
      <div className="row">
        <input
          className="family-name"
          value={family.name}
          placeholder="Nombre de la familia (ej. Pérez)"
          maxLength={LIMITS.familyNameMax}
          onChange={(e) => onChange((f) => ({ ...f, name: e.target.value }))}
        />
        {!own && (
          <button className="icon" title="Eliminar familia" onClick={onRemove}>
            🗑
          </button>
        )}
      </div>
      {own && <span className="small muted">Tu familia</span>}

      <span className="label">Responsables (Gmail)</span>
      {family.guardianEmails.map((email, i) => (
        <div className="row member" key={i}>
          <input type="email" value={email} placeholder="correo@gmail.com" onChange={(e) => setGuardian(i, e.target.value)} />
          <button className="icon" title="Quitar responsable" onClick={() => removeGuardian(i)}>
            ✕
          </button>
        </div>
      ))}
      {family.guardianEmails.length < LIMITS.maxGuardians && (
        <button className="link" onClick={() => onChange((f) => ({ ...f, guardianEmails: [...f.guardianEmails, ''] }))}>
          ＋ {family.guardianEmails.length ? 'Agregar segundo responsable' : 'Agregar responsable'}
        </button>
      )}

      <span className="label">Integrantes ({family.members.length})</span>
      {family.members.map((member) => (
        <div className="row member" key={member.id}>
          <input value={member.name} placeholder="Nombre" maxLength={LIMITS.memberNameMax} onChange={(e) => setMember(member.id, e.target.value)} />
          <button className="icon" title="Quitar integrante" onClick={() => removeMember(member.id)}>
            ✕
          </button>
        </div>
      ))}
      <button className="link" onClick={addMember} disabled={atLimit}>
        ＋ Agregar integrante
      </button>
    </div>
  );
}
