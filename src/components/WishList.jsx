// Listas de deseos (sección 5.5): vista de solo lectura y editor para la familia del integrante.
import { useEffect, useState } from 'react';
import { Icon } from './Art.jsx';
import { LIMITS } from '../../shared/limits.js';
import { api } from '../api.js';
import { newId } from '../format.js';
import PhotoPicker from './PhotoPicker.jsx';

const photoCache = new Map();

function usePhoto(eventId, memberId, item) {
  const key = `${eventId}/${memberId}/${item.id}/${item.updatedAt}`;
  const [photo, setPhoto] = useState(photoCache.get(key) ?? null);
  useEffect(() => {
    if (!item.hasPhoto || photoCache.has(key)) return;
    let cancelled = false;
    api
      .get(`/sorteos/${eventId}/deseos/${memberId}/${item.id}/foto`)
      .then(({ photo: p }) => {
        photoCache.set(key, p);
        if (!cancelled) setPhoto(p);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [eventId, memberId, item.id, item.hasPhoto, key]);
  return item.hasPhoto ? photo : null;
}

function WishItem({ eventId, memberId, item, children }) {
  const photo = usePhoto(eventId, memberId, item);
  return (
    <li className="wish">
      {item.hasPhoto && (photo ? <img className="wish-photo" src={photo} alt="" /> : <div className="wish-photo loading" />)}
      <div className="wish-body">
        <p>{item.text}</p>
        {item.url && (
          <a href={item.url} target="_blank" rel="noopener noreferrer nofollow" className="small">
            <Icon name="link" />
            Ver enlace
          </a>
        )}
        {children}
      </div>
    </li>
  );
}

/** Lista de solo lectura (la familia que le regala). */
export function WishListView({ eventId, memberId, wishes }) {
  if (wishes.length === 0) return <p className="muted small">Todavía no tiene ideas en su lista.</p>;
  return (
    <ul className="wishes">
      {wishes.map((item) => (
        <WishItem key={item.id} eventId={eventId} memberId={memberId} item={item} />
      ))}
    </ul>
  );
}

/** Editor de la lista de deseos de un integrante de mi familia. */
export function WishListEditor({ eventId, member, onChange }) {
  const [editing, setEditing] = useState(null); // null | 'new' | item
  const [error, setError] = useState('');
  const wishes = member.wishes;

  const remove = async (item) => {
    if (!confirm('¿Eliminar esta idea?')) return;
    try {
      const res = await api.del(`/sorteos/${eventId}/deseos/${member.id}/${item.id}`);
      onChange(res.wishes);
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <div className="stack-sm">
      {wishes.length === 0 && editing !== 'new' && <p className="muted small">Sin ideas todavía.</p>}
      <ul className="wishes">
        {wishes.map((item) =>
          editing?.id === item.id ? (
            <li key={item.id}>
              <WishForm eventId={eventId} memberId={member.id} item={item} onCancel={() => setEditing(null)} onSaved={(w) => (setEditing(null), onChange(w))} />
            </li>
          ) : (
            <WishItem key={item.id} eventId={eventId} memberId={member.id} item={item}>
              <div className="row">
                <button className="link small" onClick={() => setEditing(item)}>
                  Editar
                </button>
                <button className="link small danger" onClick={() => remove(item)}>
                  Eliminar
                </button>
              </div>
            </WishItem>
          ),
        )}
      </ul>
      {editing === 'new' ? (
        <WishForm eventId={eventId} memberId={member.id} onCancel={() => setEditing(null)} onSaved={(w) => (setEditing(null), onChange(w))} />
      ) : (
        wishes.length < LIMITS.maxWishes && (
          <button className="link" onClick={() => setEditing('new')} disabled={editing !== null}>
            <Icon name="plus" />
            Agregar idea ({wishes.length} de {LIMITS.maxWishes})
          </button>
        )
      )}
      {error && <p className="error">{error}</p>}
    </div>
  );
}

function WishForm({ eventId, memberId, item, onCancel, onSaved }) {
  const [text, setText] = useState(item?.text ?? '');
  const [url, setUrl] = useState(item?.url ?? '');
  const [photo, setPhoto] = useState(undefined); // undefined = mantener
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const current = usePhoto(eventId, memberId, item ?? { id: '-', hasPhoto: false });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const id = item?.id ?? newId();
      const res = await api.put(`/sorteos/${eventId}/deseos/${memberId}/${id}`, { text, url, photo });
      onSaved(res.wishes);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <form className="wish-form stack-sm" onSubmit={submit}>
      <label>
        Idea de regalo *
        <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={LIMITS.wishTextMax} rows={2} required placeholder="Ej.: un libro de dinosaurios, talla 8" />
        <span className="small muted counter">
          {text.length}/{LIMITS.wishTextMax}
        </span>
      </label>
      <label>
        Enlace (opcional)
        <input type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" maxLength={LIMITS.urlMax} />
      </label>
      <PhotoPicker value={photo} current={current} onChange={setPhoto} />
      {error && <p className="error">{error}</p>}
      <div className="row actions">
        <button type="button" className="link" onClick={onCancel}>
          Cancelar
        </button>
        <button className="primary" disabled={busy || !text.trim()}>
          {busy ? 'Guardando…' : 'Guardar idea'}
        </button>
      </div>
    </form>
  );
}
