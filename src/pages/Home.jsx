import { useCallback, useEffect, useState } from 'react';
import { LIMITS } from '../../shared/limits.js';
import { MODE_FAMILIES, MODE_INDIVIDUAL } from '../../shared/modes.js';
import { api } from '../api.js';
import { navigate } from '../router.js';
import { GiftBox, Icon } from '../components/Art.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { formatDate, formatMoney } from '../format.js';

export default function Home({ user }) {
  const [events, setEvents] = useState(null);
  const [error, setError] = useState('');
  const [creating, setCreating] = useState(false);

  const load = useCallback(() => {
    setError('');
    api
      .get('/sorteos')
      .then(setEvents)
      .catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  return (
    <div className="stack">
      <div className="row space">
        <h1>Mis sorteos</h1>
        {!creating && (
          <button className="primary" onClick={() => setCreating(true)}>
            <Icon name="plus" />
            Nuevo sorteo
          </button>
        )}
      </div>

      {creating && <NewEventForm ownEvents={(events ?? []).filter((e) => e.isOwner)} onCancel={() => setCreating(false)} />}
      {error && <p className="error">{error}</p>}

      {!events && !error && <p className="muted">Cargando…</p>}
      {events?.length === 0 && (
        <div className="card empty">
          <GiftBox />
          <h2>Todavía no tienes sorteos</h2>
          <p className="muted">
            Crea uno con "Nuevo sorteo", o pídele al organizador que te agregue con este correo:{' '}
            <strong>{user.email}</strong>
          </p>
        </div>
      )}

      {events?.map((e) => (
        <article key={e.id} className="card event-card">
          <div className="row space">
            <h2>{e.name}</h2>
            <StatusBadge status={e.status} isOwner={e.isOwner} pendingFamilies={e.pendingFamilies} mode={e.mode} />
          </div>
          <p className="muted">
            {e.date ? formatDate(e.date) : 'Sin fecha'}
            {e.place && ` · ${e.place}`}
          </p>
          <div className="row">
            {e.isOwner && <span className="badge role">Organizador</span>}
            {e.familyName && <span className="badge role">{e.mode === MODE_INDIVIDUAL ? 'Participante' : `Familia ${e.familyName}`}</span>}
            <span className="badge">{e.mode === MODE_INDIVIDUAL ? 'Individual' : 'Por familias'}</span>
            {e.budgetUsd != null && <span className="badge">Presupuesto: {formatMoney(e.budgetUsd)}</span>}
            {e.drawCount > 0 && <span className="badge">Sorteo #{e.drawCount}</span>}
          </div>
          <div className="row actions">
            {e.isOwner && (
              <button className="secondary" onClick={() => navigate(`#/sorteo/${e.id}/administrar`)}>
                Administrar
              </button>
            )}
            {e.familyName && (
              <button className="primary" onClick={() => navigate(`#/sorteo/${e.id}`)}>
                <Icon name="gift" />
                {e.mode === MODE_INDIVIDUAL ? 'Ver mi amigo secreto' : 'Ver mi familia'}
              </button>
            )}
          </div>
        </article>
      ))}
    </div>
  );
}

function NewEventForm({ ownEvents, onCancel }) {
  const [form, setForm] = useState({ mode: MODE_FAMILIES, name: '', date: '', place: '', budgetUsd: '', copyFrom: '' });
  const individual = form.mode === MODE_INDIVIDUAL;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const { id } = await api.post('/sorteos', { ...form, copyFrom: form.copyFrom || undefined });
      navigate(`#/sorteo/${id}/administrar`);
    } catch (err) {
      setError([err.message, ...(err.details ?? [])].join('\n'));
      setBusy(false);
    }
  };

  return (
    <form className="card stack" onSubmit={submit}>
      <h2>Nuevo sorteo</h2>
      <fieldset className="mode-chooser">
        <legend className="label">Tipo de sorteo</legend>
        <div className="mode-options">
          <label className={`mode-option ${!individual ? 'active' : ''}`}>
            <input type="radio" name="new-mode" checked={!individual} onChange={() => setForm((f) => ({ ...f, mode: MODE_FAMILIES }))} />
            <span>
              <strong>
                <Icon name="users" />
                Por familias
              </strong>
              <span className="small muted">Los padres ven a quién le regala cada integrante. Nadie le regala a su propia familia.</span>
            </span>
          </label>
          <label className={`mode-option ${individual ? 'active' : ''}`}>
            <input type="radio" name="new-mode" checked={individual} onChange={() => setForm((f) => ({ ...f, mode: MODE_INDIVIDUAL }))} />
            <span>
              <strong>
                <Icon name="user" />
                Individual
              </strong>
              <span className="small muted">Cada participante entra con su propio Gmail y ve solo a quién le regala.</span>
            </span>
          </label>
        </div>
        <p className="small muted">Puedes cambiarlo después, mientras no se haya hecho el sorteo.</p>
      </fieldset>
      <div className="grid-2">
        <label>
          Nombre *
          <input value={form.name} onChange={set('name')} placeholder="Navidad 2026" maxLength={LIMITS.eventNameMax} required />
        </label>
        <label>
          Fecha de la reunión
          <input type="date" value={form.date} onChange={set('date')} />
        </label>
        <label>
          Lugar
          <input value={form.place} onChange={set('place')} placeholder="Casa de los abuelos" maxLength={LIMITS.placeMax} />
        </label>
        <label>
          Presupuesto por regalo (USD)
          <input type="number" min="0" step="0.01" inputMode="decimal" value={form.budgetUsd} onChange={set('budgetUsd')} placeholder="25" />
        </label>
      </div>
      {ownEvents.length > 0 && (
        <label>
          Copiar {individual ? 'los participantes' : 'las familias'} de un sorteo anterior (opcional)
          <select value={form.copyFrom} onChange={set('copyFrom')}>
            <option value="">— Empezar desde cero —</option>
            {ownEvents.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <p className="small muted">
        {individual
          ? 'Quedas como primer participante, con tu correo. Luego agregas a los demás con su nombre y su Gmail.'
          : 'Se crea tu familia con tu correo como responsable. Luego agregas las demás familias.'}
      </p>
      {error && <p className="error">{error}</p>}
      <div className="row actions">
        <button type="button" className="link" onClick={onCancel}>
          Cancelar
        </button>
        <button className="primary" disabled={busy || !form.name.trim()}>
          {busy ? 'Creando…' : 'Crear sorteo'}
        </button>
      </div>
    </form>
  );
}
