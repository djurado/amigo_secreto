// Vista de mi familia en un sorteo (secciones 5.4 y 5.5).
import { useCallback, useEffect, useState } from 'react';
import { LIMITS } from '../../shared/limits.js';
import { MODE_INDIVIDUAL } from '../../shared/modes.js';
import { api } from '../api.js';
import { GiftBox, Houses, Icon } from '../components/Art.jsx';
import { WishListEditor, WishListView } from '../components/WishList.jsx';
import { formatDate, formatDateTime, formatMoney, hoursUntil } from '../format.js';

export default function FamilyView({ eventId }) {
  const [view, setView] = useState(null);
  const [error, setError] = useState('');
  const [revealed, setRevealed] = useState(() => new Set());

  const load = useCallback(
    () =>
      api
        .get(`/sorteos/${eventId}/mi-familia`)
        .then(setView)
        .catch((e) => setError(e.message)),
    [eventId],
  );
  useEffect(() => {
    load();
  }, [load]);

  if (error && !view) return <p className="error">{error}</p>;
  if (!view) return <p className="muted">Cargando…</p>;

  const { event, family, assignments, isOwner } = view;
  const individual = event.mode === MODE_INDIVIDUAL;
  const membersById = new Map(family.members.map((m) => [m.id, m]));
  const allRevealed = assignments && assignments.every((a) => revealed.has(a.giverId));
  const toggle = (id) =>
    setRevealed((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const setMemberWishes = (memberId, wishes) =>
    setView((v) => ({ ...v, family: { ...v.family, members: v.family.members.map((m) => (m.id === memberId ? { ...m, wishes } : m)) } }));
  const setReceiver = (memberId, changes) =>
    setView((v) => ({
      ...v,
      assignments: v.assignments.map((a) => (a.receiver.memberId === memberId ? { ...a, receiver: { ...a.receiver, ...changes } } : a)),
    }));

  return (
    <div className="stack">
      <div className="row space">
        <a href="#/">← Mis sorteos</a>
        {isOwner && <a href={`#/sorteo/${eventId}/administrar`}>Administrar sorteo</a>}
      </div>

      <section className="card event-header">
        <h1>{event.name}</h1>
        <p className="muted">
          {event.date ? formatDate(event.date) : 'Sin fecha'}
          {event.place && ` · ${event.place}`}
        </p>
        <div className="row">
          <span className="badge role">{individual ? `Participante: ${family.name}` : `Familia ${family.name}`}</span>
          {event.budgetUsd != null && <span className="badge budget">Presupuesto por regalo: {formatMoney(event.budgetUsd)}</span>}
        </div>
        {event.drawCount > 0 && (
          <p className="small muted">
            Sorteo #{event.drawCount}, realizado el {formatDateTime(event.drawnAt)}
          </p>
        )}
      </section>

      <section className="stack">
        <div className="row space">
          <h2>{individual ? '¿A quién le regalas?' : '¿A quién le regala cada uno?'}</h2>
          {assignments && !individual && (
            <button className="secondary" onClick={() => setRevealed(allRevealed ? new Set() : new Set(assignments.map((a) => a.giverId)))}>
              <Icon name={allRevealed ? 'eyeOff' : 'eye'} />
              {allRevealed ? 'Ocultar todas' : 'Revelar todas'}
            </button>
          )}
        </div>
        {!assignments ? (
          <div className="card empty">
            <Houses total={1} lit={1} label={individual ? 'Ya ingresaste' : 'Tu familia ya ingresó'} />
            <h3>{individual ? 'Ya ingresaste y estás confirmado' : 'Tu familia ya ingresó y está confirmada'}</h3>
            <p>El sorteo aún no se ha realizado.</p>
            {event.waitingForFamilies && (
              <p className="muted small">
                Se hará cuando {individual ? 'todos los participantes' : 'todas las familias'} hayan ingresado a la aplicación. Te avisaremos por correo.
              </p>
            )}
            <p className="muted small">
              Mientras tanto, puedes escribir {individual ? 'tu lista de deseos' : 'las listas de deseos de tu familia'} más abajo.
            </p>
          </div>
        ) : (
          assignments.map((a) => (
            <Assignment
              key={a.giverId}
              eventId={eventId}
              giverName={individual ? 'Tú' : membersById.get(a.giverId)?.name}
              individual={individual}
              receiver={a.receiver}
              revealed={revealed.has(a.giverId)}
              onToggle={() => toggle(a.giverId)}
              onSuggested={(availableAt) => setReceiver(a.receiver.memberId, { suggestionAvailableAt: availableAt })}
            />
          ))
        )}
      </section>

      <RenameMembers eventId={eventId} family={family} individual={individual} onSaved={setView} />

      <section className="stack">
        <h2>{individual ? 'Mi lista de deseos' : 'Listas de deseos de mi familia'}</h2>
        <p className="muted small">
          {individual
            ? `La ve solo quien te tiene como amigo secreto. Hasta ${LIMITS.maxWishes} ideas.`
            : `Las ve tu familia y la familia que le regala a cada integrante. Hasta ${LIMITS.maxWishes} ideas por persona.`}
        </p>
        {family.members.map((m) => (
          <div key={m.id} className="card">
            {!individual && <h3>{m.name}</h3>}
            <WishListEditor eventId={eventId} member={m} onChange={(w) => setMemberWishes(m.id, w)} />
          </div>
        ))}
      </section>
    </div>
  );
}

function Assignment({ eventId, giverName, individual, receiver, revealed, onToggle, onSuggested }) {
  const [sending, setSending] = useState(false);
  const [note, setNote] = useState('');
  const waitHours = receiver.suggestionAvailableAt ? hoursUntil(receiver.suggestionAvailableAt) : 0;

  const askSuggestions = async () => {
    setSending(true);
    setNote('');
    try {
      const res = await api.post(`/sorteos/${eventId}/deseos/${receiver.memberId}/pedir-sugerencias`);
      onSuggested(res.availableAt);
      setNote(individual ? 'Listo: le pedimos ideas, sin decir quién lo pidió.' : 'Listo: le pedimos ideas a su familia, sin decir quién lo pidió.');
    } catch (e) {
      if (e.details?.availableAt) onSuggested(e.details.availableAt);
      setNote(e.message);
    } finally {
      setSending(false);
    }
  };

  return (
    <article className="card assignment">
      <div className="assignment-head">
        {!revealed && <GiftBox className="small" />}
        <h3>{giverName}</h3>
        <button className={revealed ? 'link' : 'primary'} onClick={onToggle}>
          {revealed ? (
            <>
              <Icon name="eyeOff" />
              Ocultar
            </>
          ) : (
            <>
              <Icon name="gift" />
              Revelar
            </>
          )}
        </button>
      </div>
      {revealed && (
        <>
          <div className="reveal" aria-live="polite">
            <GiftBox open />
            <p className="reveal-label">{individual ? 'Este año le regalas a' : 'Le regala a'}</p>
            <p className="receiver">{receiver.name}</p>
            {receiver.familyName && !individual && <p className="receiver-family">Familia {receiver.familyName}</p>}
          </div>
          <div className="receiver-wishes">
            <h4>Su lista de deseos</h4>
            <WishListView eventId={eventId} memberId={receiver.memberId} wishes={receiver.wishes} />
            <div className="row">
              <button className="secondary small-btn" onClick={askSuggestions} disabled={sending || waitHours > 0}>
                {waitHours === 0 && <Icon name="mail" />}
                {waitHours > 0 ? `Ya se pidió; podrás volver a pedir en ${waitHours} h` : 'Pedir sugerencias'}
              </button>
            </div>
            {note && <p className="small">{note}</p>}
          </div>
        </>
      )}
    </article>
  );
}

/** RF-43: corregir nombres de los integrantes de mi familia. */
function RenameMembers({ eventId, family, individual, onSaved }) {
  const [editing, setEditing] = useState(false);
  const [names, setNames] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const start = () => {
    setNames(Object.fromEntries(family.members.map((m) => [m.id, m.name])));
    setError('');
    setEditing(true);
  };

  const save = async () => {
    setBusy(true);
    setError('');
    try {
      const view = await api.patch(`/sorteos/${eventId}/mi-familia`, { members: family.members.map((m) => ({ id: m.id, name: names[m.id] })) });
      onSaved(view);
      setEditing(false);
    } catch (e) {
      setError([e.message, ...(e.details ?? [])].join('\n'));
    } finally {
      setBusy(false);
    }
  };

  if (!editing) {
    return (
      <div className="row">
        <button className="link" onClick={start}>
          <Icon name="edit" />
          {individual ? 'Corregir mi nombre' : 'Corregir nombres de mi familia'}
        </button>
      </div>
    );
  }
  return (
    <section className="card stack-sm">
      <h2>{individual ? 'Corregir mi nombre' : 'Corregir nombres'}</h2>
      <p className="muted small">
        {individual
          ? 'Puedes corregir cómo se escribe tu nombre.'
          : 'Puedes corregir cómo se escribe cada nombre. Para agregar o quitar integrantes, pídeselo al organizador.'}
      </p>
      {family.members.map((m) => (
        <input key={m.id} value={names[m.id] ?? ''} maxLength={LIMITS.memberNameMax} onChange={(e) => setNames((n) => ({ ...n, [m.id]: e.target.value }))} />
      ))}
      {error && <p className="error">{error}</p>}
      <div className="row actions">
        <button className="link" onClick={() => setEditing(false)}>
          Cancelar
        </button>
        <button className="primary" onClick={save} disabled={busy}>
          {individual ? 'Guardar' : 'Guardar nombres'}
        </button>
      </div>
    </section>
  );
}
