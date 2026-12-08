import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { LIMITS } from '../../shared/limits.js';
import { familiesToParticipants, MODE_FAMILIES, MODE_INDIVIDUAL, modeOf, participantsToFamilies, TERMS } from '../../shared/modes.js';
import { countMembers, normalizeEmail, validateForDraw, validateForSave } from '../../shared/validation.js';
import { api } from '../api.js';
import { Houses, Icon } from '../components/Art.jsx';
import { RunLog, RunStatus } from '../components/RunLog.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { formatDateTime, newId } from '../format.js';
import { navigate } from '../router.js';

const DrawProgress = lazy(() => import('../components/DrawProgress.jsx'));

const editable = (e) => ({
  mode: modeOf(e),
  name: e.name ?? '',
  date: e.date ?? '',
  place: e.place ?? '',
  budgetUsd: e.budgetUsd ?? '',
  families: e.families ?? [],
});
const toPayload = (draft) => ({
  ...draft,
  budgetUsd: draft.budgetUsd === '' ? null : Number(draft.budgetUsd),
  // En el modo individual, un correo vacío significa "todavía sin correo".
  families: draft.mode === MODE_INDIVIDUAL ? draft.families.map((p) => ({ ...p, guardianEmails: p.guardianEmails.filter((e) => e.trim()) })) : draft.families,
});

export default function EventEditor({ eventId, user }) {
  const [event, setEvent] = useState(null);
  const [draft, setDraft] = useState(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);
  const [drawState, setDrawState] = useState(null);
  const [invited, setInvited] = useState(() => new Set());
  const [refreshing, setRefreshing] = useState(false);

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

  const individual = draft.mode === MODE_INDIVIDUAL;
  const t = TERMS[draft.mode];
  const total = countMembers(draft.families);
  const atLimit = total >= LIMITS.maxMembers;
  const update = (changes) => setDraft((d) => ({ ...d, ...changes }));
  const updateFamily = (familyId, fn) => update({ families: draft.families.map((f) => (f.id === familyId ? fn(f) : f)) });
  const isOwnFamily = (f) => f.guardianEmails.some((e) => normalizeEmail(e) === normalizeEmail(ownerEmail));

  // RF-35: el sorteo se habilita cuando todas las familias (guardadas) ingresaron.
  const savedIds = new Set(event.families.map((f) => f.id));
  const joinedIds = new Set(event.joinedFamilyIds);
  const statusOf = (f) => (!savedIds.has(f.id) ? 'new' : joinedIds.has(f.id) ? 'joined' : 'pending');
  const pending = draft.families.filter((f) => statusOf(f) !== 'joined');
  const joinedCount = draft.families.length - pending.length;

  /** Actualiza solo el estado de ingreso, sin perder cambios sin guardar. */
  const refreshJoined = async () => {
    setRefreshing(true);
    try {
      const data = await api.get(`/sorteos/${eventId}`);
      setEvent((e) => ({ ...e, joinedFamilyIds: data.joinedFamilyIds }));
    } catch (e) {
      setMessage({ type: 'error', text: e.message });
    } finally {
      setRefreshing(false);
    }
  };

  const resend = async (family) => {
    setMessage(null);
    try {
      const res = await api.post(`/sorteos/${eventId}/familias/${family.id}/reenviar-invitacion`);
      setInvited((s) => new Set(s).add(family.id));
      setMessage({
        type: 'ok',
        text: individual ? `Invitación reenviada a ${family.name}.` : `Invitación reenviada a la familia ${family.name} (${res.sent} correo${res.sent === 1 ? '' : 's'}).`,
      });
    } catch (e) {
      setMessage({ type: 'error', text: e.message });
      if (e.status === 409) refreshJoined();
    }
  };

  const save = async () => {
    setBusy(true);
    setMessage(null);
    try {
      const data = await api.put(`/sorteos/${eventId}`, { ...toPayload(draft), version: event.version });
      setEvent(data);
      setDraft(editable(data));
      const notified = data.notified ? ` Se envió la invitación por correo a ${data.notified} ${data.notified === 1 ? 'persona nueva' : 'personas nuevas'}.` : '';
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
    if (again && !confirm(`Ya se realizó el sorteo #${event.drawCount}. Si sorteas de nuevo, todas las asignaciones cambiarán y ${individual ? 'todos los participantes' : 'todas las familias'} recibirán un correo. ¿Continuar?`)) return;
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
    if (individual) {
      if (isOwnFamily(family)) return alert('No puedes quitarte del sorteo: eres el organizador.');
      if (!confirm(`¿Quitar a "${family.name || 'participante sin nombre'}" del sorteo?`)) return;
    } else {
      if (isOwnFamily(family)) return alert('No puedes eliminar tu propia familia: eres el organizador.');
      if (!confirm(`¿Eliminar la familia "${family.name || 'sin nombre'}" y sus integrantes?`)) return;
    }
    update({ families: draft.families.filter((f) => f.id !== family.id) });
  };

  /** RF-38: cambiar el tipo de sorteo antes del primer sorteo. */
  const changeMode = (mode) => {
    if (mode === draft.mode) return;
    if (mode === MODE_INDIVIDUAL) {
      if (!confirm('Cada integrante pasará a ser un participante con su propio Gmail. Después revisa y completa los correos que falten. ¿Continuar?')) return;
      update({ mode, families: familiesToParticipants(draft.families, { newId, ownerEmail, ownerName: user?.displayName }) });
    } else {
      if (!confirm('Cada participante pasará a ser una familia de una persona. Después puedes renombrar las familias y agregarles integrantes. ¿Continuar?')) return;
      update({ mode, families: participantsToFamilies(draft.families) });
    }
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
        <ModeChooser mode={draft.mode} onChange={changeMode} locked={event.drawCount > 0} />
      </section>

      <section className="stack">
        <div className="row space">
          <h2>
            {t.Many}{' '}
            <span className="muted small">
              {individual ? `(${total} de ${LIMITS.maxMembers})` : `(${draft.families.length} familias · ${total} de ${LIMITS.maxMembers} integrantes)`}
            </span>
          </h2>
          <button className="secondary" onClick={addFamily} disabled={atLimit}>
            <Icon name="plus" />
            Agregar {t.one}
          </button>
        </div>
        {atLimit && (
          <p className="warn-box card">
            Se alcanzó el máximo de {LIMITS.maxMembers} {individual ? 'participantes' : 'integrantes'} por sorteo.
          </p>
        )}
        {individual ? (
          <div className="card participants">
            {draft.families.map((p) => (
              <ParticipantRow
                key={p.id}
                participant={p}
                own={isOwnFamily(p)}
                status={statusOf(p)}
                invited={invited.has(p.id)}
                onResend={() => resend(p)}
                onChange={(fn) => updateFamily(p.id, fn)}
                onRemove={() => removeFamily(p)}
              />
            ))}
            {draft.families.length === 0 && <p className="muted small">Todavía no hay participantes.</p>}
          </div>
        ) : (
        <div className="families">
          {draft.families.map((family) => (
            <FamilyCard
              key={family.id}
              family={family}
              own={isOwnFamily(family)}
              status={statusOf(family)}
              invited={invited.has(family.id)}
              onResend={() => resend(family)}
              atLimit={atLimit}
              onChange={(fn) => updateFamily(family.id, fn)}
              onRemove={() => removeFamily(family)}
            />
          ))}
        </div>
        )}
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

      {pending.length > 0 && drawErrors.length === 0 && (
        <div className="card warn-box stack-sm">
          <Houses total={draft.families.length} lit={joinedCount} label={`Ingresaron ${joinedCount} de ${draft.families.length}`} />
          <strong>
            Ingresaron {joinedCount} de {draft.families.length} {t.many}. El sorteo se habilita cuando {t.all} hayan ingresado.
          </strong>
          <ul className="pending-list">
            {pending.map((f) => (
              <li key={f.id}>
                {f.name || `${t.One} sin nombre`}
                {statusOf(f) === 'new' ? ': recibirá la invitación al guardar' : ': todavía no ha ingresado'}
              </li>
            ))}
          </ul>
          <p className="small muted">
            {individual
              ? 'Un participante ingresa cuando abre el sorteo con su Gmail. Puedes reenviarle la invitación, corregir su correo o quitarlo del sorteo.'
              : 'Una familia ingresa cuando uno de sus responsables abre el sorteo con su Gmail. Puedes reenviarle la invitación desde su tarjeta, cambiar el correo responsable o quitar la familia.'}
          </p>
          <div className="row">
            <button className="secondary small-btn" onClick={refreshJoined} disabled={refreshing}>
              <Icon name="refresh" />
              {refreshing ? 'Actualizando…' : 'Actualizar estado'}
            </button>
          </div>
        </div>
      )}

      {event.status === 'volver_a_sortear' && !dirty && (
        <p className="card warn-box">
          Agregaste o quitaste {individual ? 'participantes' : 'integrantes'} después del sorteo. {individual ? 'Los participantes siguen' : 'Las familias siguen'} viendo el
          sorteo anterior hasta que vuelvas a sortear.
        </p>
      )}

      {message && <p className={message.type === 'ok' ? 'success' : 'error'}>{message.text}</p>}

      <div className="row actions sticky-actions">
        <button className="secondary" onClick={save} disabled={busy || !dirty || saveErrors.length > 0}>
          Guardar cambios
        </button>
        <button className="primary" onClick={startDraw} disabled={busy || drawErrors.length > 0 || pending.length > 0 || event.drawInProgress || (drawState && !drawState.result && !drawState.error)}>
          <Icon name="shuffle" />
          {event.drawInProgress ? 'Sorteo en curso…' : event.drawCount > 0 ? 'Volver a sortear' : 'Realizar sorteo'}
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
          Cada responsable recibe un correo cuando lo agregas, con un enlace para ingresar, y otro cuando se hace el sorteo. También puedes enviar el
          enlace de la aplicación por WhatsApp:
        </p>
        <div className="row">
          <code className="share">{appUrl}</code>
          <button className="secondary" onClick={() => navigator.clipboard.writeText(appUrl).then(() => setMessage({ type: 'ok', text: 'Enlace copiado.' }))}>
            Copiar enlace
          </button>
        </div>
        <p className="small muted">
          {individual ? (
            <>
              Como organizador no ves las asignaciones de los demás. La tuya está en <a href={`#/sorteo/${eventId}`}>Ver mi amigo secreto</a>.
            </>
          ) : (
            <>
              Como organizador no ves las asignaciones de otras familias. Las de tu familia están en <a href={`#/sorteo/${eventId}`}>Ver mi familia</a>.
            </>
          )}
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

function ModeChooser({ mode, onChange, locked }) {
  const options = [
    [MODE_FAMILIES, 'users', 'Por familias', 'Cada familia tiene 1 o 2 responsables con Gmail, que ven a quién le regala cada integrante. Nadie le regala a alguien de su propia familia.'],
    [MODE_INDIVIDUAL, 'user', 'Individual', 'Cada participante tiene su propio Gmail y ve solo a quién le regala él. Cualquiera puede regalarle a cualquiera.'],
  ];
  return (
    <fieldset className="mode-chooser" disabled={locked}>
      <legend className="label">Tipo de sorteo</legend>
      <div className="mode-options">
        {options.map(([value, icon, title, description]) => (
          <label key={value} className={`mode-option ${mode === value ? 'active' : ''}`}>
            <input type="radio" name="mode" value={value} checked={mode === value} onChange={() => onChange(value)} />
            <span>
              <strong>
                <Icon name={icon} />
                {title}
              </strong>
              <span className="small muted">{description}</span>
            </span>
          </label>
        ))}
      </div>
      {locked && <p className="small muted">El tipo de sorteo solo se puede cambiar antes del primer sorteo.</p>}
    </fieldset>
  );
}

/** Modo individual: un participante = un nombre y un Gmail. */
function ParticipantRow({ participant, own, status, invited, onResend, onChange, onRemove }) {
  const setName = (name) => onChange((p) => ({ ...p, name, members: [{ ...p.members[0], name }] }));
  const setEmail = (email) => onChange((p) => ({ ...p, guardianEmails: [email] }));
  return (
    <div className="participant">
      <input value={participant.members[0]?.name ?? ''} placeholder="Nombre" maxLength={LIMITS.memberNameMax} onChange={(e) => setName(e.target.value)} />
      <input type="email" value={participant.guardianEmails[0] ?? ''} placeholder="correo@gmail.com" onChange={(e) => setEmail(e.target.value)} />
      <div className="row participant-status">
        {own ? <span className="badge role">Tú</span> : JOIN_BADGES[status]}
        {status === 'pending' && !own && (
          <button className="link small" onClick={onResend} disabled={invited}>
            {!invited && <Icon name="mail" />}
            {invited ? 'Reenviada' : 'Reenviar'}
          </button>
        )}
        {!own && (
          <button className="icon" title="Quitar participante" aria-label="Quitar participante" onClick={onRemove}>
            <Icon name="close" />
          </button>
        )}
      </div>
    </div>
  );
}

const JOIN_BADGES = {
  joined: (
    <span className="badge ok">
      <Icon name="check" />
      Ingresó
    </span>
  ),
  pending: (
    <span className="badge warn">
      <Icon name="clock" />
      Pendiente
    </span>
  ),
  new: <span className="badge">Se invitará al guardar</span>,
};

function FamilyCard({ family, own, status, invited, onResend, atLimit, onChange, onRemove }) {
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
          <button className="icon" title="Eliminar familia" aria-label="Eliminar familia" onClick={onRemove}>
            <Icon name="trash" />
          </button>
        )}
      </div>
      <div className="row">
        {own ? <span className="badge role">Tu familia</span> : JOIN_BADGES[status]}
        {status === 'pending' && !own && (
          <button className="link small" onClick={onResend} disabled={invited}>
            {!invited && <Icon name="mail" />}
            {invited ? 'Invitación reenviada' : 'Reenviar invitación'}
          </button>
        )}
      </div>

      <span className="label">Responsables (Gmail)</span>
      {family.guardianEmails.map((email, i) => (
        <div className="row member" key={i}>
          <input type="email" value={email} placeholder="correo@gmail.com" onChange={(e) => setGuardian(i, e.target.value)} />
          <button className="icon" title="Quitar responsable" aria-label="Quitar responsable" onClick={() => removeGuardian(i)}>
            <Icon name="close" />
          </button>
        </div>
      ))}
      {family.guardianEmails.length < LIMITS.maxGuardians && (
        <button className="link" onClick={() => onChange((f) => ({ ...f, guardianEmails: [...f.guardianEmails, ''] }))}>
          <Icon name="plus" />
          {family.guardianEmails.length ? 'Agregar segundo responsable' : 'Agregar responsable'}
        </button>
      )}

      <span className="label">Integrantes ({family.members.length})</span>
      {family.members.map((member) => (
        <div className="row member" key={member.id}>
          <input value={member.name} placeholder="Nombre" maxLength={LIMITS.memberNameMax} onChange={(e) => setMember(member.id, e.target.value)} />
          <button className="icon" title="Quitar integrante" aria-label="Quitar integrante" onClick={() => removeMember(member.id)}>
            <Icon name="close" />
          </button>
        </div>
      ))}
      <button className="link" onClick={addMember} disabled={atLimit}>
        <Icon name="plus" />
        Agregar integrante
      </button>
    </div>
  );
}
