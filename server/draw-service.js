// Realiza el sorteo (secciones 7.2 y 7.6 de ESPECIFICACIONES.md).
//
// - El resultado completo solo existe en memoria; se guarda cifrado y separado por familia.
// - Cada paso queda en drawRuns/{eventId}_{requestId}, SIN nombres, correos ni asignaciones.
// - El mismo requestId nunca produce dos sorteos (pulsar dos veces o reintentar es seguro).
// - Los fallos temporales al guardar se reintentan hasta 3 veces; todo se guarda en una sola
//   transacción, así que nunca quedan resultados a medias.
import { drawChain } from '../shared/draw.js';
import { LIMITS } from '../shared/limits.js';
import { isIndividual, termsOf } from '../shared/modes.js';
import { validateForDraw } from '../shared/validation.js';
import { encryptJSON, KEY_VERSION } from './crypto.js';
import { drawDone } from './emails.js';
import { conflict, forbidden, HttpError, unprocessable } from './errors.js';
import { db } from './firebase-admin.js';
import { sendMail } from './mailer.js';
import { col, ctx, currentMemberIds, eventLink, loadEvent, nowIso, pendingFamilies, resultRef, runRef } from './store.js';

/** Ganchos para pruebas: simular fallos temporales al guardar. */
export const testHooks = { failCommits: 0 };

const REQUEST_ID_RE = /^[\w-]{8,64}$/;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** RF-35: no se sortea hasta que todas las familias hayan ingresado. */
function assertAllJoined(event) {
  const pending = pendingFamilies(event);
  if (pending.length === 0) return;
  const t = termsOf(event.data);
  throw unprocessable(
    pending.length === 1 ? `Falta 1 ${t.one} por ingresar a la aplicación.` : `Faltan ${pending.length} ${t.many} por ingresar a la aplicación.`,
    pending.map((f) => (isIndividual(event.data) ? `${f.name} todavía no ha ingresado.` : `La familia ${f.name} todavía no ha ingresado.`)),
  );
}

function createRunLog(ref, entries) {
  return {
    async add(message, level = 'info', fields = {}) {
      entries.push({ at: nowIso(), level, message });
      // Si falla escribir el registro, el sorteo continúa: el registro es informativo.
      await ref.update({ ...fields, log: entries }).catch(() => {});
    },
  };
}

export async function runDraw({ eventId, user, requestId, appUrl }) {
  if (!REQUEST_ID_RE.test(String(requestId ?? ''))) throw new HttpError(400, 'Falta el identificador de la solicitud.');
  const ref = runRef(eventId, requestId);

  // Idempotencia: si esta pulsación ya se procesó, se devuelve lo que pasó.
  const previous = await ref.get();
  if (previous.exists) {
    const run = previous.data();
    if (run.ownerUid !== user.uid) throw forbidden();
    return { drawNumber: run.drawNumber, status: run.status, duplicate: true };
  }

  // Toma el candado del evento (un sorteo a la vez) y crea el registro.
  let drawNumber;
  let firstEntry;
  const eventRef = col.events().doc(eventId);
  await db().runTransaction(async (tx) => {
    const event = await loadEvent(eventId, tx);
    if (event.ownerUid !== user.uid) throw forbidden('Solo el organizador puede realizar el sorteo.');
    assertAllJoined(event); // antes de crear el registro: así no se acumulan intentos vacíos
    const lock = event.drawLock;
    if (lock && lock.requestId !== requestId && Date.now() - Date.parse(lock.startedAt) < LIMITS.drawLockMs) {
      throw conflict('Ya hay un sorteo en curso para este evento.');
    }
    drawNumber = (event.draw?.count ?? 0) + 1;
    const startedAt = nowIso();
    firstEntry = { at: startedAt, level: 'info', message: `Inicio del sorteo #${drawNumber}` };
    tx.update(eventRef, { drawLock: { requestId, startedAt } });
    tx.create(ref, {
      eventId,
      ownerUid: user.uid,
      requestId,
      drawNumber,
      status: 'en_curso',
      attempt: 1,
      maxAttempts: LIMITS.drawMaxAttempts,
      startedAt,
      finishedAt: null,
      log: [firstEntry],
    });
  });

  const log = createRunLog(ref, [firstEntry]);

  const releaseLock = () =>
    db()
      .runTransaction(async (tx) => {
        const snap = await tx.get(eventRef);
        if (snap.exists && snap.data().drawLock?.requestId === requestId) tx.update(eventRef, { drawLock: null });
      })
      .catch(() => {});

  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(
      () => reject(new HttpError(504, 'Se superó el tiempo máximo de 60 segundos. El sorteo se canceló sin publicar nada.')),
      LIMITS.drawTimeoutMs,
    );
  });

  try {
    const result = await Promise.race([execute({ eventId, user, requestId, drawNumber, log, appUrl }), timeout]);
    return result;
  } catch (err) {
    const message = err instanceof HttpError ? err.message : 'Error inesperado del servidor.';
    await log.add(`✖ ${message}`, 'error', { status: 'error', finishedAt: nowIso() });
    await releaseLock();
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

async function execute({ eventId, user, requestId, drawNumber, log, appUrl }) {
  await log.add('Permisos verificados');

  const event = await loadEvent(eventId);
  const errors = validateForDraw(event.data, event.data.ownerEmail);
  if (errors.length) {
    await log.add(`Validación con ${errors.length} error(es)`, 'error');
    throw unprocessable('El sorteo tiene errores que corregir.', errors);
  }
  assertAllJoined(event); // por si cambió un responsable justo antes de sortear
  const families = event.data.families;
  const memberCount = families.reduce((n, f) => n + f.members.length, 0);
  await log.add(
    isIndividual(event.data)
      ? `Validación correcta: ${memberCount} participantes`
      : `Validación correcta: ${families.length} familias, ${memberCount} integrantes`,
  );

  await log.add('Calculando la cadena…');
  const participants = families.flatMap((f) => f.members.map((m) => ({ memberId: m.id, familyId: f.id })));
  const { chain, discarded } = drawChain(participants);
  await log.add(`Cadena encontrada (${discarded} combinaciones descartadas)`);

  // Agrupa por familia que regala y cifra cada grupo por separado.
  const byFamily = new Map(families.map((f) => [f.id, []]));
  chain.forEach((giver, i) => {
    const receiver = chain[(i + 1) % chain.length];
    byFamily.get(giver.familyId).push({
      giverMemberId: giver.memberId,
      receiverMemberId: receiver.memberId,
      receiverFamilyId: receiver.familyId,
    });
  });
  const encrypted = [...byFamily].map(([familyId, assignments]) => [familyId, encryptJSON(assignments, ctx.result(eventId, familyId))]);
  await log.add(`Cifrando resultados: ${encrypted.length} de ${encrypted.length} ${termsOf(event.data).many}`);

  await log.add('Guardando resultados…');
  const drawnAt = nowIso();
  for (let attempt = 1; ; attempt++) {
    try {
      await commit({ eventId, requestId, drawNumber, drawnAt, encrypted, memberIds: currentMemberIds(event) });
      break;
    } catch (err) {
      if (err instanceof HttpError || attempt >= LIMITS.drawMaxAttempts) throw err instanceof HttpError ? err : new HttpError(503, 'No se pudieron guardar los resultados después de 3 intentos.');
      await log.add(`⚠ Error al guardar (conexión con la base de datos). Reintentando (intento ${attempt + 1} de ${LIMITS.drawMaxAttempts})…`, 'aviso', {
        status: 'reintentando',
        attempt: attempt + 1,
      });
      await sleep(500 * attempt);
    }
  }
  await log.add('Resultados guardados', 'info', { status: 'en_curso' });

  // Correos: si fallan, el sorteo igual queda hecho (RF-65).
  const guardians = [...new Set(families.flatMap((f) => f.guardianEmails))];
  try {
    const sent = await sendMail({ bcc: guardians, ...drawDone({ drawNumber, eventName: event.data.name, individual: isIndividual(event.data), link: eventLink(appUrl, eventId) }) });
    await log.add(`Correos enviados: ${sent} de ${guardians.length}`);
  } catch {
    await log.add(`⚠ No se pudieron enviar los correos (0 de ${guardians.length}). El sorteo sí quedó realizado.`, 'aviso');
  }

  await log.add(`✔ Sorteo #${drawNumber} realizado`, 'info', { status: 'completado', finishedAt: nowIso() });
  return { drawNumber, status: 'completado' };
}

async function commit({ eventId, requestId, drawNumber, drawnAt, encrypted, memberIds }) {
  if (testHooks.failCommits > 0) {
    testHooks.failCommits--;
    throw new Error('Fallo simulado');
  }
  const eventRef = col.events().doc(eventId);
  await db().runTransaction(async (tx) => {
    const snap = await tx.get(eventRef);
    const old = await tx.get(col.results().where('eventId', '==', eventId));
    if (!snap.exists) throw new HttpError(404, 'El sorteo fue eliminado mientras se realizaba.');
    if (snap.data().drawLock?.requestId !== requestId) throw conflict('Otro sorteo tomó el control de este evento.');

    const keep = new Set(encrypted.map(([familyId]) => `${eventId}_${familyId}`));
    old.docs.filter((d) => !keep.has(d.id)).forEach((d) => tx.delete(d.ref));
    for (const [familyId, assignments] of encrypted) {
      tx.set(resultRef(eventId, familyId), { eventId, familyId, drawCount: drawNumber, drawnAt, keyVersion: KEY_VERSION, assignments });
    }
    tx.update(eventRef, { draw: { count: drawNumber, drawnAt, memberIds }, drawLock: null });
  });
}
