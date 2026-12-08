// Operaciones de la API (sección 8 de ESPECIFICACIONES.md). Cada una recibe al usuario ya
// autenticado y solo descifra y devuelve lo que su papel en el sorteo le permite ver.
import { FieldValue } from 'firebase-admin/firestore';
import { LIMITS } from '../shared/limits.js';
import { familiesToParticipants, isIndividual, MODE_FAMILIES, MODE_INDIVIDUAL, modeOf, participantsToFamilies, syncParticipantNames } from '../shared/modes.js';
import { nameKey, normalizeEmail, validateForSave } from '../shared/validation.js';
import { decryptJSON, emailHash, encryptJSON, KEY_VERSION } from './crypto.js';
import { runDraw } from './draw-service.js';
import { addedToEvent, suggestionRequest } from './emails.js';
import { badRequest, conflict, forbidden, HttpError, notFound, unprocessable } from './errors.js';
import { db } from './firebase-admin.js';
import { sendMail } from './mailer.js';
import {
  col,
  ctx,
  deleteQuery,
  drawStatus,
  eventFields,
  eventLink,
  familyJoined,
  loadEvent,
  loadFamilyResult,
  loadWishItems,
  listEventsFor,
  memberIndex,
  newId,
  nowIso,
  pendingFamilies,
  roleOf,
  suggestionRef,
  wishRef,
} from './store.js';

const ID_RE = /^[\w-]{1,64}$/;
const str = (v) => (typeof v === 'string' ? v.trim() : '');
const checkId = (id, what = 'identificador') => {
  if (!ID_RE.test(String(id ?? ''))) throw badRequest(`El ${what} no es válido.`);
  return id;
};

// ---------------------------------------------------------------- Datos de entrada

function parseBudget(value) {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : NaN;
}

/** Normaliza los datos del sorteo que envía el organizador. */
function parseEventInput(body) {
  if (!body || typeof body !== 'object') throw badRequest('Faltan los datos del sorteo.');
  const families = Array.isArray(body.families) ? body.families : [];
  const seenIds = new Set();
  const uniqueId = (id) => {
    const value = ID_RE.test(String(id ?? '')) ? id : newId();
    if (seenIds.has(value)) throw badRequest('Hay identificadores repetidos.');
    seenIds.add(value);
    return value;
  };
  const mode = body.mode === MODE_INDIVIDUAL ? MODE_INDIVIDUAL : MODE_FAMILIES;
  const parsed = families.map((f) => ({
    id: uniqueId(f?.id),
    name: str(f?.name),
    guardianEmails: (Array.isArray(f?.guardianEmails) ? f.guardianEmails : []).map(str).filter(Boolean),
    members: (Array.isArray(f?.members) ? f.members : []).map((m) => ({ id: uniqueId(m?.id), name: str(m?.name) })),
  }));
  return {
    mode,
    name: str(body.name),
    date: str(body.date),
    place: str(body.place),
    budgetUsd: parseBudget(body.budgetUsd),
    families: mode === MODE_INDIVIDUAL ? syncParticipantNames(parsed) : parsed,
  };
}

const assertValid = (data, ownerEmail) => {
  const errors = validateForSave(data, ownerEmail);
  if (errors.length) throw unprocessable('Hay datos que corregir.', errors);
};

// ---------------------------------------------------------------- Correos

/** RF-61: avisa a los correos responsables nuevos (no al organizador). */
async function notifyAdded(eventId, data, previousEmails, ownerEmail, appUrl) {
  const before = new Set(previousEmails.map(normalizeEmail));
  const sends = [];
  for (const family of data.families) {
    for (const email of family.guardianEmails) {
      const key = normalizeEmail(email);
      if (before.has(key) || key === normalizeEmail(ownerEmail)) continue;
      const mail = addedToEvent({ organizerName: data.ownerName, familyName: family.name, eventName: data.name, individual: isIndividual(data), link: eventLink(appUrl, eventId) });
      sends.push(sendMail({ to: [email], ...mail }).then(() => 1, () => 0));
    }
  }
  const results = await Promise.all(sends);
  return { notified: results.reduce((a, b) => a + b, 0), failed: results.filter((r) => r === 0).length };
}

const allGuardians = (data) => data.families.flatMap((f) => f.guardianEmails);

// ---------------------------------------------------------------- Vistas

function summary(event, user) {
  const { isOwner, family } = roleOf(event, user);
  return {
    id: event.id,
    mode: modeOf(event.data),
    name: event.data.name,
    date: event.data.date,
    place: event.data.place,
    budgetUsd: event.data.budgetUsd,
    isOwner,
    familyName: family?.name ?? null,
    status: drawStatus(event),
    drawCount: event.draw?.count ?? 0,
    drawnAt: event.draw?.drawnAt ?? null,
    pendingFamilies: isOwner ? pendingFamilies(event).length : null,
  };
}

async function ownerDetail(event) {
  const runs = await col.runs().where('eventId', '==', event.id).get();
  return {
    id: event.id,
    version: event.version,
    ...event.data,
    mode: modeOf(event.data),
    status: drawStatus(event),
    joinedFamilyIds: event.data.families.filter((f) => familyJoined(event, f)).map((f) => f.id),
    drawCount: event.draw?.count ?? 0,
    drawnAt: event.draw?.drawnAt ?? null,
    drawInProgress: Boolean(event.drawLock && Date.now() - Date.parse(event.drawLock.startedAt) < LIMITS.drawLockMs),
    runs: runs.docs
      .map((d) => {
        const r = d.data();
        return { requestId: r.requestId, drawNumber: r.drawNumber, status: r.status, startedAt: r.startedAt, finishedAt: r.finishedAt, log: r.log };
      })
      .sort((a, b) => b.startedAt.localeCompare(a.startedAt)),
  };
}

const publicWish = (item) => ({ id: item.id, text: item.text, url: item.url ?? null, hasPhoto: Boolean(item.photo), updatedAt: item.updatedAt });

async function requireOwner(eventId, user) {
  const event = await loadEvent(checkId(eventId));
  if (event.ownerUid !== user.uid) throw forbidden('Solo el organizador puede administrar este sorteo.');
  return event;
}

async function requireGuardian(eventId, user) {
  const event = await loadEvent(checkId(eventId));
  const { family, isOwner } = roleOf(event, user);
  if (!family) throw forbidden('No eres responsable de ninguna familia en este sorteo.');
  return { event, family, isOwner };
}

/** ids de los integrantes a quienes les regala mi familia, según el sorteo vigente. */
async function receiversOf(event, family) {
  if (!event.draw) return new Map();
  const result = await loadFamilyResult(event.id, family.id);
  return new Map((result?.assignments ?? []).map((a) => [a.receiverMemberId, a]));
}

/** RF-53 / RF-54: quién edita y quién ve una lista de deseos. */
async function wishAccess(event, family, memberId) {
  const own = family.members.some((m) => m.id === memberId);
  if (own) return { canEdit: true };
  const receivers = await receiversOf(event, family);
  if (receivers.has(memberId)) return { canEdit: false };
  throw forbidden('No tienes acceso a esta lista de deseos.');
}

// ---------------------------------------------------------------- Operaciones

export async function listEvents(user) {
  const events = await listEventsFor(user);
  return events
    .map((e) => summary(e, user))
    .filter((s) => s.isOwner || s.familyName)
    .sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999') || a.name.localeCompare(b.name));
}

export async function createEvent(user, body, appUrl) {
  const input = parseEventInput({ ...body, families: [] });
  const individual = input.mode === MODE_INDIVIDUAL;
  let families = [];
  if (body?.copyFrom) {
    const source = await requireOwner(body.copyFrom, user);
    families = source.data.families.map((f) => ({
      id: newId(),
      name: f.name,
      guardianEmails: [...f.guardianEmails],
      members: f.members.map((m) => ({ id: newId(), name: m.name })),
    }));
    // RF-21 y RF-38: si el sorteo copiado es de otro tipo, se convierte.
    if (individual && !isIndividual(source.data)) {
      families = familiesToParticipants(families, { newId, ownerEmail: user.email, ownerName: user.name });
    } else if (!individual && isIndividual(source.data)) {
      families = participantsToFamilies(families);
    }
  }
  if (!families.some((f) => f.guardianEmails.some((e) => normalizeEmail(e) === user.email))) {
    const ownerName = user.name.slice(0, LIMITS.memberNameMax);
    const taken = individual && families.some((f) => nameKey(f.name) === nameKey(ownerName));
    const name = taken ? `${ownerName} (organizador)`.slice(0, LIMITS.memberNameMax) : ownerName;
    families.unshift({
      id: newId(),
      name: individual ? name : `Familia de ${user.name.split(' ')[0]}`.slice(0, LIMITS.familyNameMax),
      guardianEmails: [user.rawEmail],
      members: [{ id: newId(), name: individual ? name : ownerName }],
    });
  }
  const data = { ...input, families, ownerEmail: user.rawEmail, ownerName: user.name };
  assertValid(data, user.email);

  const ref = col.events().doc();
  await ref.set({ ownerUid: user.uid, version: 1, createdAt: nowIso(), draw: null, drawLock: null, joinedHashes: [], ...eventFields(ref.id, data) });
  const mail = await notifyAdded(ref.id, data, [], user.email, appUrl);
  return { id: ref.id, ...mail };
}

export async function getEvent(user, eventId) {
  return ownerDetail(await requireOwner(eventId, user));
}

export async function updateEvent(user, eventId, body, appUrl) {
  checkId(eventId);
  const input = parseEventInput(body);
  let previous;
  let data;
  await db().runTransaction(async (tx) => {
    const event = await loadEvent(eventId, tx);
    if (event.ownerUid !== user.uid) throw forbidden('Solo el organizador puede administrar este sorteo.');
    if (body.version !== event.version) throw conflict('Alguien modificó este sorteo mientras lo editabas. Recarga la página para ver los cambios.');
    if (input.mode !== modeOf(event.data) && event.draw) {
      throw conflict('El tipo de sorteo (por familias o individual) solo se puede cambiar antes del primer sorteo.');
    }
    previous = event;
    data = { ...input, ownerEmail: event.data.ownerEmail, ownerName: event.data.ownerName };
    assertValid(data, event.data.ownerEmail);
    const fields = eventFields(eventId, data);
    // Un responsable quitado deja de contar como "ingresó" (RF-35).
    const joinedHashes = event.joinedHashes.filter((h) => fields.guardianHashes.includes(h));
    tx.update(col.events().doc(eventId), { ...fields, joinedHashes, version: event.version + 1 });
  });

  // Integrantes eliminados: se borran sus listas de deseos y fotos.
  const kept = new Set(data.families.flatMap((f) => f.members.map((m) => m.id)));
  const removed = [...memberIndex(previous).keys()].filter((id) => !kept.has(id));
  for (const memberId of removed) {
    await deleteQuery(col.wishes().where('eventId', '==', eventId).where('memberId', '==', memberId));
    await suggestionRef(eventId, memberId).delete();
  }

  const mail = await notifyAdded(eventId, data, allGuardians(previous.data), previous.data.ownerEmail, appUrl);
  return { ...(await getEvent(user, eventId)), ...mail };
}

export async function deleteEvent(user, eventId) {
  await requireOwner(eventId, user);
  for (const c of [col.results(), col.wishes(), col.suggestions(), col.runs()]) {
    await deleteQuery(c.where('eventId', '==', eventId));
  }
  await col.events().doc(eventId).delete();
  return { deleted: true };
}

/** RF-36: reenvía la invitación a una familia que todavía no ingresó. */
export async function resendInvitation(user, eventId, familyId, appUrl) {
  const event = await requireOwner(eventId, user);
  const family = event.data.families.find((f) => f.id === checkId(familyId, 'identificador de familia'));
  if (!family) throw notFound('No está en este sorteo. Si lo acabas de agregar, guarda los cambios primero.');
  const individual = isIndividual(event.data);
  if (familyJoined(event, family)) {
    throw conflict(`${individual ? family.name : `La familia ${family.name}`} ya ingresó; no hace falta reenviarle la invitación.`);
  }
  const mail = addedToEvent({ organizerName: event.data.ownerName, familyName: family.name, eventName: event.data.name, individual, link: eventLink(appUrl, event.id) });
  try {
    await sendMail({ to: family.guardianEmails, ...mail });
  } catch {
    throw new HttpError(502, 'No se pudo enviar el correo. Intenta de nuevo en unos minutos.');
  }
  return { sent: family.guardianEmails.length };
}

export async function draw(user, eventId, body, appUrl) {
  checkId(eventId);
  return runDraw({ eventId, user, requestId: body?.requestId, appUrl });
}

export async function myFamily(user, eventId) {
  const { event, family, isOwner } = await requireGuardian(eventId, user);

  // RF-35: abrir el sorteo confirma que la familia ingresó. Solo se escribe la primera vez.
  const hash = emailHash(user.email);
  if (!event.joinedHashes.includes(hash)) {
    await col.events().doc(event.id).update({ joinedHashes: FieldValue.arrayUnion(hash) });
    event.joinedHashes.push(hash);
  }
  const index = memberIndex(event);
  const result = event.draw ? await loadFamilyResult(event.id, family.id) : null;

  const wishesFor = async (memberId) => (await loadWishItems(event.id, memberId)).map(publicWish);
  const members = await Promise.all(family.members.map(async (m) => ({ id: m.id, name: m.name, wishes: await wishesFor(m.id) })));

  let assignments = null;
  if (result) {
    const order = new Map(family.members.map((m, i) => [m.id, i]));
    assignments = await Promise.all(
      result.assignments
        .filter((a) => order.has(a.giverMemberId))
        .sort((a, b) => order.get(a.giverMemberId) - order.get(b.giverMemberId))
        .map(async (a) => {
          const receiver = index.get(a.receiverMemberId);
          const suggestion = await suggestionRef(event.id, a.receiverMemberId).get();
          const last = suggestion.exists ? Date.parse(suggestion.data().lastRequestedAt) : 0;
          return {
            giverId: a.giverMemberId,
            receiver: receiver
              ? {
                  memberId: a.receiverMemberId,
                  name: receiver.member.name,
                  familyName: receiver.family.name,
                  wishes: await wishesFor(a.receiverMemberId),
                  suggestionAvailableAt: last ? new Date(last + LIMITS.suggestionCooldownMs).toISOString() : null,
                }
              : { memberId: a.receiverMemberId, name: '(integrante eliminado)', familyName: '', wishes: [], suggestionAvailableAt: null },
          };
        }),
    );
  }

  return {
    event: {
      id: event.id,
      mode: modeOf(event.data),
      name: event.data.name,
      date: event.data.date,
      place: event.data.place,
      budgetUsd: event.data.budgetUsd,
      drawCount: event.draw?.count ?? 0,
      drawnAt: event.draw?.drawnAt ?? null,
      waitingForFamilies: pendingFamilies(event).length > 0,
    },
    isOwner,
    family: { id: family.id, name: family.name, members },
    assignments,
  };
}

/** RF-43: los responsables corrigen nombres; no agregan ni quitan integrantes. */
export async function renameMembers(user, eventId, body) {
  checkId(eventId);
  const names = new Map((Array.isArray(body?.members) ? body.members : []).map((m) => [m?.id, str(m?.name)]));
  await db().runTransaction(async (tx) => {
    const event = await loadEvent(eventId, tx);
    const { family } = roleOf(event, user);
    if (!family) throw forbidden('No eres responsable de ninguna familia en este sorteo.');
    const ids = family.members.map((m) => m.id);
    if (names.size !== ids.length || !ids.every((id) => names.has(id))) {
      throw badRequest('Solo se pueden corregir nombres; no se pueden agregar ni quitar integrantes.');
    }
    family.members = family.members.map((m) => ({ ...m, name: names.get(m.id) }));
    if (isIndividual(event.data)) family.name = family.members[0].name; // RF-43 en modo individual
    assertValid(event.data, event.data.ownerEmail);
    tx.update(col.events().doc(eventId), { ...eventFields(eventId, event.data), version: event.version + 1 });
  });
  return myFamily(user, eventId);
}

export async function getWishes(user, eventId, memberId) {
  const { event, family } = await requireGuardian(eventId, user);
  const access = await wishAccess(event, family, checkId(memberId));
  return { canEdit: access.canEdit, wishes: (await loadWishItems(event.id, memberId)).map(publicWish) };
}

export async function getWishPhoto(user, eventId, memberId, itemId) {
  const { event, family } = await requireGuardian(eventId, user);
  await wishAccess(event, family, checkId(memberId));
  const snap = await wishRef(event.id, memberId, checkId(itemId)).get();
  if (!snap.exists) throw notFound('La idea ya no existe.');
  const item = decryptJSON(snap.data().item, ctx.wish(event.id, memberId, itemId));
  if (!item.photo) throw notFound('La idea no tiene foto.');
  return { photo: item.photo };
}

function parseWish(body) {
  const text = str(body?.text);
  if (!text) throw badRequest('Escribe la idea de regalo.');
  if (text.length > LIMITS.wishTextMax) throw badRequest(`La idea admite hasta ${LIMITS.wishTextMax} caracteres.`);

  const url = str(body?.url) || null;
  if (url) {
    let parsed;
    try {
      parsed = new URL(url);
    } catch {
      throw badRequest('El enlace no es válido.');
    }
    if (parsed.protocol !== 'https:' || url.length > LIMITS.urlMax) throw badRequest('El enlace debe empezar con https://');
  }

  let photo = body?.photo; // string = nueva, null = quitar, undefined = mantener
  if (photo !== undefined && photo !== null) {
    if (typeof photo !== 'string' || !/^data:image\/(jpeg|webp|png);base64,[A-Za-z0-9+/=]+$/.test(photo)) throw badRequest('La foto no es válida.');
    if (photo.length > LIMITS.photoMaxChars) throw badRequest('La foto es demasiado grande; recórtala o elige otra.');
  }
  return { text, url, photo };
}

export async function saveWish(user, eventId, memberId, itemId, body) {
  const { event, family } = await requireGuardian(eventId, user);
  const access = await wishAccess(event, family, checkId(memberId));
  if (!access.canEdit) throw forbidden('Solo la familia del integrante puede editar su lista de deseos.');
  checkId(itemId);
  const input = parseWish(body);

  const ref = wishRef(event.id, memberId, itemId);
  await db().runTransaction(async (tx) => {
    const existing = await tx.get(ref);
    const siblings = await tx.get(col.wishes().where('eventId', '==', event.id).where('memberId', '==', memberId));
    if (!existing.exists && siblings.size >= LIMITS.maxWishes) throw unprocessable(`Cada integrante puede tener hasta ${LIMITS.maxWishes} ideas.`);

    const context = ctx.wish(event.id, memberId, itemId);
    const old = existing.exists ? decryptJSON(existing.data().item, context) : {};
    const photo = input.photo === undefined ? (old.photo ?? null) : input.photo;
    const now = nowIso();
    tx.set(ref, {
      eventId: event.id,
      memberId,
      itemId,
      createdAt: existing.exists ? existing.data().createdAt : now,
      updatedAt: now,
      keyVersion: KEY_VERSION,
      item: encryptJSON({ text: input.text, url: input.url, photo }, context),
    });
  });
  return getWishes(user, eventId, memberId);
}

export async function deleteWish(user, eventId, memberId, itemId) {
  const { event, family } = await requireGuardian(eventId, user);
  const access = await wishAccess(event, family, checkId(memberId));
  if (!access.canEdit) throw forbidden('Solo la familia del integrante puede editar su lista de deseos.');
  await wishRef(event.id, memberId, checkId(itemId)).delete();
  return getWishes(user, eventId, memberId);
}

/** RF-56 a RF-58: correo anónimo, una vez cada 24 horas por integrante. */
export async function requestSuggestions(user, eventId, memberId, appUrl) {
  const { event, family } = await requireGuardian(eventId, user);
  const receivers = await receiversOf(event, family);
  if (!receivers.has(checkId(memberId))) throw forbidden('Solo puedes pedir sugerencias para las personas a quienes les regala tu familia.');
  const target = memberIndex(event).get(memberId);
  if (!target) throw notFound('Ese integrante ya no está en el sorteo.');

  const ref = suggestionRef(event.id, memberId);
  const now = Date.now();
  let previous = null;
  await db().runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    previous = snap.exists ? snap.data().lastRequestedAt : null;
    if (previous && now - Date.parse(previous) < LIMITS.suggestionCooldownMs) {
      const availableAt = new Date(Date.parse(previous) + LIMITS.suggestionCooldownMs).toISOString();
      throw new HttpError(429, 'Ya se pidieron sugerencias para esta persona hace poco.', { availableAt });
    }
    tx.set(ref, { eventId: event.id, memberId, lastRequestedAt: new Date(now).toISOString() });
  });

  try {
    await sendMail({
      to: target.family.guardianEmails,
      ...suggestionRequest({ memberName: target.member.name, eventName: event.data.name, individual: isIndividual(event.data), link: eventLink(appUrl, event.id) }),
    });
  } catch {
    // Si el correo no salió, se puede volver a intentar de inmediato.
    await (previous ? ref.set({ eventId: event.id, memberId, lastRequestedAt: previous }) : ref.delete());
    throw new HttpError(502, 'No se pudo enviar el correo. Intenta de nuevo en unos minutos.');
  }
  return { availableAt: new Date(now + LIMITS.suggestionCooldownMs).toISOString() };
}

