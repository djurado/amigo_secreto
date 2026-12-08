// Lectura y escritura en Firestore. Todo el contenido pasa por encryptJSON/decryptJSON (sección 9).
import { randomUUID } from 'node:crypto';
import { normalizeEmail } from '../shared/validation.js';
import { decryptJSON, emailHash, encryptJSON, KEY_VERSION } from './crypto.js';
import { notFound } from './errors.js';
import { db } from './firebase-admin.js';

export const col = {
  events: () => db().collection('events'),
  results: () => db().collection('familyResults'),
  wishes: () => db().collection('wishItems'),
  suggestions: () => db().collection('suggestionRequests'),
  runs: () => db().collection('drawRuns'),
};

export const ctx = {
  event: (eventId) => `event:${eventId}`,
  result: (eventId, familyId) => `result:${eventId}:${familyId}`,
  wish: (eventId, memberId, itemId) => `wish:${eventId}:${memberId}:${itemId}`,
};

export const newId = () => randomUUID();

/** Enlace directo a un sorteo, para los correos. */
export const eventLink = (appUrl, eventId) => `${appUrl}/#/sorteo/${eventId}`;
export const nowIso = () => new Date().toISOString();

export const resultRef = (eventId, familyId) => col.results().doc(`${eventId}_${familyId}`);
export const wishRef = (eventId, memberId, itemId) => col.wishes().doc(`${eventId}_${memberId}_${itemId}`);
export const suggestionRef = (eventId, memberId) => col.suggestions().doc(`${eventId}_${memberId}`);
export const runRef = (eventId, requestId) => col.runs().doc(`${eventId}_${requestId}`);

/** Convierte un documento de `events` en { id, ownerUid, version, data (descifrado), draw }. */
export function hydrateEvent(snap) {
  if (!snap.exists) throw notFound();
  const doc = snap.data();
  return {
    id: snap.id,
    ownerUid: doc.ownerUid,
    version: doc.version ?? 1,
    createdAt: doc.createdAt,
    data: decryptJSON(doc.data, ctx.event(snap.id)),
    draw: doc.draw ?? null,
    drawLock: doc.drawLock ?? null,
    joinedHashes: doc.joinedHashes ?? [],
  };
}

export async function loadEvent(eventId, tx) {
  const ref = col.events().doc(eventId);
  return hydrateEvent(tx ? await tx.get(ref) : await ref.get());
}

/** Campos a escribir en `events` a partir de los datos en claro. */
export function eventFields(eventId, data) {
  const hashes = new Set(data.families.flatMap((f) => f.guardianEmails.map((e) => emailHash(normalizeEmail(e)))));
  return {
    data: encryptJSON(data, ctx.event(eventId)),
    guardianHashes: [...hashes],
    keyVersion: KEY_VERSION,
    updatedAt: nowIso(),
  };
}

/** Sorteos donde el usuario es organizador o responsable. */
export async function listEventsFor(user) {
  const [asGuardian, asOwner] = await Promise.all([
    col.events().where('guardianHashes', 'array-contains', emailHash(user.email)).get(),
    col.events().where('ownerUid', '==', user.uid).get(),
  ]);
  const byId = new Map();
  for (const snap of [...asGuardian.docs, ...asOwner.docs]) byId.set(snap.id, snap);
  return [...byId.values()].map(hydrateEvent);
}

/** Papel del usuario en un sorteo. */
export function roleOf(event, user) {
  const family = event.data.families.find((f) => f.guardianEmails.some((e) => normalizeEmail(e) === user.email)) ?? null;
  return { isOwner: event.ownerUid === user.uid, family };
}

/** Mapa memberId → { member, family }. */
export function memberIndex(event) {
  const index = new Map();
  for (const family of event.data.families) {
    for (const member of family.members) index.set(member.id, { member, family });
  }
  return index;
}

/**
 * RF-35: una familia "ingresó" cuando al menos uno de sus responsables actuales abrió el sorteo.
 * La familia del organizador cuenta como ingresada desde que crea el sorteo.
 */
export function familyJoined(event, family) {
  const joined = new Set(event.joinedHashes);
  const owner = normalizeEmail(event.data.ownerEmail);
  return family.guardianEmails.some((e) => normalizeEmail(e) === owner || joined.has(emailHash(normalizeEmail(e))));
}

export const pendingFamilies = (event) => event.data.families.filter((f) => !familyJoined(event, f));

export const currentMemberIds = (event) => event.data.families.flatMap((f) => f.members.map((m) => m.id)).sort();

/** sin_sortear | sorteado | volver_a_sortear (sección 4.3). */
export function drawStatus(event) {
  if (!event.draw) return 'sin_sortear';
  const drawn = [...event.draw.memberIds].sort();
  const current = currentMemberIds(event);
  const same = drawn.length === current.length && drawn.every((id, i) => id === current[i]);
  return same ? 'sorteado' : 'volver_a_sortear';
}

/** Asignaciones descifradas de una familia: [{ giverMemberId, receiverMemberId, receiverFamilyId }] o null. */
export async function loadFamilyResult(eventId, familyId) {
  const snap = await resultRef(eventId, familyId).get();
  if (!snap.exists) return null;
  const doc = snap.data();
  return { drawCount: doc.drawCount, drawnAt: doc.drawnAt, assignments: decryptJSON(doc.assignments, ctx.result(eventId, familyId)) };
}

/** Ideas de la lista de deseos de un integrante, descifradas. */
export async function loadWishItems(eventId, memberId) {
  const snap = await col.wishes().where('eventId', '==', eventId).where('memberId', '==', memberId).get();
  return snap.docs
    .map((d) => {
      const doc = d.data();
      return { id: doc.itemId, createdAt: doc.createdAt, updatedAt: doc.updatedAt, ...decryptJSON(doc.item, ctx.wish(eventId, memberId, doc.itemId)) };
    })
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

/** Borra en lotes todos los documentos de una consulta. */
export async function deleteQuery(query) {
  const snap = await query.get();
  for (let i = 0; i < snap.docs.length; i += 400) {
    const batch = db().batch();
    snap.docs.slice(i, i + 400).forEach((d) => batch.delete(d.ref));
    await batch.commit();
  }
  return snap.size;
}
