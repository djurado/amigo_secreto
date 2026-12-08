// Pruebas de punta a punta de la API contra los emuladores (RNF-06):
// permisos, cifrado en la base de datos, sorteo, listas de deseos y correos.
import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { apiClient, clearFirestore, googleToken, setupEnv } from './helpers.js';

setupEnv();
const { handleApi } = await import('../../server/app.js');
const { outbox } = await import('../../server/mailer.js');
const { testHooks } = await import('../../server/draw-service.js');
const { db } = await import('../../server/firebase-admin.js');

const PHOTO = `data:image/jpeg;base64,${Buffer.from('foto-de-prueba').toString('base64')}`;

const users = {};
let eventId;
let event;

const familiesInput = () => [
  {
    id: 'fa',
    name: 'Pérez',
    guardianEmails: ['ana@gmail.com'],
    members: [
      { id: 'm-ana', name: 'Ana Pérez' },
      { id: 'm-luis', name: 'Luisito Pérez' },
    ],
  },
  {
    id: 'fb',
    name: 'Gómez',
    guardianEmails: ['Beto.Gomez@gmail.com', 'carla@gmail.com'],
    members: [
      { id: 'm-beto', name: 'Beto Gómez' },
      { id: 'm-carla', name: 'Carla Gómez' },
      { id: 'm-sofi', name: 'Sofía Gómez' },
    ],
  },
  {
    id: 'fc',
    name: 'Ruiz',
    guardianEmails: ['dani@gmail.com'],
    members: [
      { id: 'm-dani', name: 'Dani Ruiz' },
      { id: 'm-teo', name: 'Teo Ruiz' },
    ],
  },
];
const SECRET_STRINGS = ['Pérez', 'Gómez', 'Ruiz', 'Luisito', 'Sofía', 'Navidad', 'Casa de la abuela', 'carla@gmail.com', 'dani@gmail.com', 'Beto'];
const ALL_MEMBERS = familiesInput().flatMap((f) => f.members.map((m) => m.id));

async function allDocs(collection) {
  const snap = await db().collection(collection).get();
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

/** Mapa completo giver → receiver, armado juntando lo que ve cada familia por separado. */
async function fullChain() {
  const edges = new Map();
  for (const who of ['ana', 'beto', 'dani']) {
    const res = await users[who].get(`/sorteos/${eventId}/mi-familia`);
    for (const a of res.body.assignments) edges.set(a.giverId, a.receiver.memberId);
  }
  return edges;
}

beforeAll(async () => {
  await clearFirestore();
  for (const [key, email] of Object.entries({
    ana: 'ana@gmail.com',
    beto: 'betogomez@gmail.com',
    carla: 'carla@gmail.com',
    dani: 'dani@gmail.com',
    eva: 'eva@gmail.com',
    work: 'jefe@empresa.com',
  })) {
    users[key] = apiClient(handleApi, await googleToken(email, key[0].toUpperCase() + key.slice(1)));
  }
});

describe('autenticación', () => {
  it('rechaza cuentas que no son @gmail.com (RF-02)', async () => {
    const res = await users.work.get('/sorteos');
    expect(res.status).toBe(403);
    expect(res.body.error).toContain('@gmail.com');
  });

  it('rechaza solicitudes sin sesión', async () => {
    const res = await handleApi({ method: 'GET', path: '/sorteos', headers: {} });
    expect(res.status).toBe(401);
  });
});

describe('organizar un sorteo', () => {
  it('crea el sorteo con la familia del organizador (RF-20)', async () => {
    const res = await users.ana.post('/sorteos', { name: 'Navidad 2026', date: '2026-12-24', place: 'Casa de la abuela', budgetUsd: 25 });
    expect(res.status).toBe(200);
    eventId = res.body.id;

    const detail = await users.ana.get(`/sorteos/${eventId}`);
    expect(detail.body.families).toHaveLength(1);
    expect(detail.body.families[0].guardianEmails).toEqual(['ana@gmail.com']);
    event = detail.body;
  });

  it('guarda las familias y avisa solo a los responsables nuevos (RF-27, RF-61)', async () => {
    outbox.length = 0;
    const res = await users.ana.put(`/sorteos/${eventId}`, { ...event, families: familiesInput() });
    expect(res.status).toBe(200);
    event = res.body;
    const recipients = outbox.flatMap((m) => m.to).sort();
    expect(recipients).toEqual(['Beto.Gomez@gmail.com', 'carla@gmail.com', 'dani@gmail.com']);
    expect(outbox[0].text).toContain('Navidad 2026');
    expect(outbox[0].text).toContain(`http://localhost:5173/#/sorteo/${eventId}`);
  });

  it('al inicio solo ingresó la familia del organizador (RF-35)', async () => {
    const detail = await users.ana.get(`/sorteos/${eventId}`);
    expect(detail.body.joinedFamilyIds).toEqual(['fa']);
    expect((await users.ana.get('/sorteos')).body[0]).toMatchObject({ status: 'sin_sortear', pendingFamilies: 2 });
    // Los responsables no ven cuántas familias faltan en su lista.
    expect((await users.beto.get('/sorteos')).body[0].pendingFamilies).toBeNull();
  });

  it('detecta ediciones simultáneas', async () => {
    const res = await users.ana.put(`/sorteos/${eventId}`, { ...event, version: event.version - 1 });
    expect(res.status).toBe(409);
  });

  it('rechaza datos inválidos', async () => {
    const families = familiesInput();
    families[2].guardianEmails = ['dani@hotmail.com'];
    const res = await users.ana.put(`/sorteos/${eventId}`, { ...event, families });
    expect(res.status).toBe(422);
    expect(res.body.details.join()).toContain('no es de Gmail');
  });

  it('cada usuario ve solo sus sorteos, con su papel', async () => {
    const ana = await users.ana.get('/sorteos');
    expect(ana.body).toMatchObject([{ id: eventId, isOwner: true, familyName: 'Pérez', budgetUsd: 25 }]);
    const beto = await users.beto.get('/sorteos');
    expect(beto.body).toMatchObject([{ id: eventId, isOwner: false, familyName: 'Gómez' }]);
    const eva = await users.eva.get('/sorteos');
    expect(eva.body).toEqual([]);
  });

  it('solo el organizador administra el sorteo', async () => {
    expect((await users.beto.get(`/sorteos/${eventId}`)).status).toBe(403);
    expect((await users.beto.put(`/sorteos/${eventId}`, event)).status).toBe(403);
    expect((await users.beto.post(`/sorteos/${eventId}/sortear`, { requestId: randomUUID() })).status).toBe(403);
    expect((await users.eva.get(`/sorteos/${eventId}/mi-familia`)).status).toBe(403);
  });
});

describe('sorteo', () => {
  it('antes del sorteo, la familia está inscrita sin asignaciones (RF-44)', async () => {
    const res = await users.carla.get(`/sorteos/${eventId}/mi-familia`);
    expect(res.body.assignments).toBeNull();
    expect(res.body.event.waitingForFamilies).toBe(true);
    expect(res.body.family.members.map((m) => m.name)).toEqual(['Beto Gómez', 'Carla Gómez', 'Sofía Gómez']);
  });

  it('abrir el sorteo confirma el ingreso; basta un responsable por familia (RF-35)', async () => {
    const detail = await users.ana.get(`/sorteos/${eventId}`);
    expect(detail.body.joinedFamilyIds.sort()).toEqual(['fa', 'fb']);
  });

  it('no permite sortear mientras falte una familia, ni deja registro (RF-35)', async () => {
    const res = await users.ana.post(`/sorteos/${eventId}/sortear`, { requestId: randomUUID() });
    expect(res.status).toBe(422);
    expect(res.body.error).toBe('Falta 1 familia por ingresar a la aplicación.');
    expect(res.body.details).toEqual(['La familia Ruiz todavía no ha ingresado.']);
    expect((await users.ana.get(`/sorteos/${eventId}`)).body.runs).toHaveLength(0);
  });

  it('el organizador reenvía la invitación solo a familias pendientes (RF-36)', async () => {
    outbox.length = 0;
    const res = await users.ana.post(`/sorteos/${eventId}/familias/fc/reenviar-invitacion`);
    expect(res.status).toBe(200);
    expect(outbox).toHaveLength(1);
    expect(outbox[0].to).toEqual(['dani@gmail.com']);
    expect(outbox[0].subject).toContain('Te agregaron');

    expect((await users.ana.post(`/sorteos/${eventId}/familias/fb/reenviar-invitacion`)).status).toBe(409);
    expect((await users.ana.post(`/sorteos/${eventId}/familias/no-existe/reenviar-invitacion`)).status).toBe(404);
    expect((await users.beto.post(`/sorteos/${eventId}/familias/fc/reenviar-invitacion`)).status).toBe(403);
    expect(outbox).toHaveLength(1);
  });

  it('cuando entra la última familia, se habilita el sorteo', async () => {
    await users.dani.get(`/sorteos/${eventId}/mi-familia`);
    const detail = await users.ana.get(`/sorteos/${eventId}`);
    expect(detail.body.joinedFamilyIds.sort()).toEqual(['fa', 'fb', 'fc']);
    expect((await users.ana.get('/sorteos')).body[0].pendingFamilies).toBe(0);
  });

  it('realiza el sorteo y avisa a todos los responsables (RF-62)', async () => {
    outbox.length = 0;
    const requestId = randomUUID();
    const res = await users.ana.post(`/sorteos/${eventId}/sortear`, { requestId });
    expect(res.body).toMatchObject({ drawNumber: 1, status: 'completado' });
    expect(outbox).toHaveLength(1);
    expect(outbox[0].bcc).toHaveLength(4);
    expect(outbox[0].subject).toContain('Ya se hizo el sorteo');
    expect(outbox[0].text).toContain(`#/sorteo/${eventId}`);

    // Idempotencia: la misma pulsación no sortea de nuevo.
    const again = await users.ana.post(`/sorteos/${eventId}/sortear`, { requestId });
    expect(again.body).toMatchObject({ drawNumber: 1, duplicate: true });
    expect((await users.ana.get('/sorteos')).body[0].drawCount).toBe(1);
  });

  it('forma una sola cadena sin regalos dentro de la misma familia (R1-R4)', async () => {
    const edges = await fullChain();
    expect([...edges.keys()].sort()).toEqual([...ALL_MEMBERS].sort());
    expect([...edges.values()].sort()).toEqual([...ALL_MEMBERS].sort());
    const familyOf = new Map(familiesInput().flatMap((f) => f.members.map((m) => [m.id, f.id])));
    for (const [giver, receiver] of edges) expect(familyOf.get(giver)).not.toBe(familyOf.get(receiver));
    // Recorre el círculo desde cualquier integrante: debe pasar por todos antes de volver.
    let current = ALL_MEMBERS[0];
    for (let i = 0; i < ALL_MEMBERS.length; i++) current = edges.get(current);
    expect(current).toBe(ALL_MEMBERS[0]);
    const visited = new Set();
    current = ALL_MEMBERS[0];
    do {
      visited.add(current);
      current = edges.get(current);
    } while (current !== ALL_MEMBERS[0]);
    expect(visited.size).toBe(ALL_MEMBERS.length);
  });

  it('cada familia, incluido el organizador, ve solo sus propias asignaciones', async () => {
    const ana = await users.ana.get(`/sorteos/${eventId}/mi-familia`);
    expect(ana.body.isOwner).toBe(true);
    expect(ana.body.assignments.map((a) => a.giverId)).toEqual(['m-ana', 'm-luis']);
    const beto = await users.beto.get(`/sorteos/${eventId}/mi-familia`);
    const carla = await users.carla.get(`/sorteos/${eventId}/mi-familia`);
    expect(beto.body.assignments.map((a) => a.giverId)).toEqual(['m-beto', 'm-carla', 'm-sofi']);
    expect(carla.body).toEqual(beto.body);
    // El detalle del organizador no incluye asignaciones.
    const detail = await users.ana.get(`/sorteos/${eventId}`);
    expect(JSON.stringify(detail.body)).not.toContain('receiver');
  });

  it('la base de datos no contiene nada legible (C-04)', async () => {
    const raw = JSON.stringify([
      ...(await allDocs('events')),
      ...(await allDocs('familyResults')),
      ...(await allDocs('drawRuns')),
    ]);
    for (const secret of SECRET_STRINGS) expect(raw).not.toContain(secret);
    for (const id of ALL_MEMBERS) expect(JSON.stringify(await allDocs('familyResults'))).not.toContain(id);
  });

  it('reintenta fallos temporales y lo deja en el registro, sin datos secretos (sección 7.6)', async () => {
    testHooks.failCommits = 1;
    const res = await users.ana.post(`/sorteos/${eventId}/sortear`, { requestId: randomUUID() });
    expect(res.body).toMatchObject({ drawNumber: 2, status: 'completado' });
    const detail = await users.ana.get(`/sorteos/${eventId}`);
    const run = detail.body.runs[0];
    const messages = run.log.map((l) => l.message).join('\n');
    expect(messages).toContain('Reintentando (intento 2 de 3)');
    expect(messages).toContain('✔ Sorteo #2 realizado');
    expect(detail.body.runs).toHaveLength(2); // RF-34: se conservan todos los registros
    for (const secret of SECRET_STRINGS) expect(JSON.stringify(detail.body.runs)).not.toContain(secret);
  });
});

describe('cambios después del sorteo', () => {
  it('si se cambia el responsable que ingresó, la familia vuelve a estar pendiente (RF-35)', async () => {
    const withEva = (await users.ana.get(`/sorteos/${eventId}`)).body;
    const families = withEva.families.map((f) => (f.id === 'fc' ? { ...f, guardianEmails: ['eva@gmail.com'] } : f));
    const saved = await users.ana.put(`/sorteos/${eventId}`, { ...withEva, families });
    expect(saved.body.joinedFamilyIds.sort()).toEqual(['fa', 'fb']);
    expect((await users.ana.post(`/sorteos/${eventId}/sortear`, { requestId: randomUUID() })).status).toBe(422);

    // Se devuelve el correo original: debe volver a ingresar, porque su ingreso anterior se borró.
    const back = saved.body.families.map((f) => (f.id === 'fc' ? { ...f, guardianEmails: ['dani@gmail.com'] } : f));
    const restored = await users.ana.put(`/sorteos/${eventId}`, { ...saved.body, families: back });
    expect(restored.body.joinedFamilyIds).not.toContain('fc');
    await users.dani.get(`/sorteos/${eventId}/mi-familia`);
    expect((await users.ana.get(`/sorteos/${eventId}`)).body.joinedFamilyIds).toContain('fc');
  });

  it('un responsable corrige nombres sin obligar a sortear de nuevo (RF-43)', async () => {
    const edges = await fullChain();
    const giverOfSofi = [...edges].find(([, r]) => r === 'm-sofi')[0];
    const giverFamily = giverOfSofi.startsWith('m-ana') || giverOfSofi === 'm-luis' ? 'ana' : 'dani';

    const members = [
      { id: 'm-beto', name: 'Beto Gómez' },
      { id: 'm-carla', name: 'Carla Gómez' },
      { id: 'm-sofi', name: 'Sofi Gómez' },
    ];
    const res = await users.carla.patch(`/sorteos/${eventId}/mi-familia`, { members });
    expect(res.status).toBe(200);
    expect((await users.ana.get('/sorteos')).body[0].status).toBe('sorteado');

    const view = await users[giverFamily].get(`/sorteos/${eventId}/mi-familia`);
    expect(view.body.assignments.find((a) => a.receiver.memberId === 'm-sofi').receiver.name).toBe('Sofi Gómez');
  });

  it('no permite agregar ni quitar integrantes, ni nombres repetidos', async () => {
    const add = await users.carla.patch(`/sorteos/${eventId}/mi-familia`, {
      members: [
        { id: 'm-beto', name: 'Beto' },
        { id: 'm-carla', name: 'Carla' },
        { id: 'm-sofi', name: 'Sofi' },
        { id: 'nuevo', name: 'Nuevo' },
      ],
    });
    expect(add.status).toBe(400);
    const dup = await users.carla.patch(`/sorteos/${eventId}/mi-familia`, {
      members: [
        { id: 'm-beto', name: 'Beto' },
        { id: 'm-carla', name: 'beto' },
        { id: 'm-sofi', name: 'Sofi' },
      ],
    });
    expect(dup.status).toBe(422);
  });
});

describe('listas de deseos', () => {
  let giverFamilyOfSofi;
  let otherFamily;

  beforeAll(async () => {
    const edges = await fullChain();
    const giver = [...edges].find(([, r]) => r === 'm-sofi')[0];
    giverFamilyOfSofi = ['m-ana', 'm-luis'].includes(giver) ? 'ana' : 'dani';
    otherFamily = giverFamilyOfSofi === 'ana' ? 'dani' : 'ana';
  });

  it('la familia del integrante escribe la lista, con foto (RF-50 a RF-53)', async () => {
    const res = await users.beto.put(`/sorteos/${eventId}/deseos/m-sofi/idea-1`, {
      text: 'Un libro de dinosaurios',
      url: 'https://example.com/libro',
      photo: PHOTO,
    });
    expect(res.status).toBe(200);
    expect(res.body.wishes).toMatchObject([{ id: 'idea-1', text: 'Un libro de dinosaurios', hasPhoto: true }]);
  });

  it('la ve la familia que le regala, pero no otra (RF-54)', async () => {
    const giver = await users[giverFamilyOfSofi].get(`/sorteos/${eventId}/deseos/m-sofi`);
    expect(giver.body).toMatchObject({ canEdit: false, wishes: [{ text: 'Un libro de dinosaurios' }] });
    const photo = await users[giverFamilyOfSofi].get(`/sorteos/${eventId}/deseos/m-sofi/idea-1/foto`);
    expect(photo.body.photo).toBe(PHOTO);

    expect((await users[otherFamily].get(`/sorteos/${eventId}/deseos/m-sofi`)).status).toBe(403);
    expect((await users[otherFamily].get(`/sorteos/${eventId}/deseos/m-sofi/idea-1/foto`)).status).toBe(403);
    expect((await users.eva.get(`/sorteos/${eventId}/deseos/m-sofi`)).status).toBe(403);
  });

  it('solo la familia del integrante la edita', async () => {
    const res = await users[giverFamilyOfSofi].put(`/sorteos/${eventId}/deseos/m-sofi/idea-2`, { text: 'Intruso' });
    expect(res.status).toBe(403);
  });

  it('limita a 5 ideas y valida enlaces', async () => {
    for (let i = 2; i <= 5; i++) {
      expect((await users.beto.put(`/sorteos/${eventId}/deseos/m-sofi/idea-${i}`, { text: `Idea ${i}` })).status).toBe(200);
    }
    expect((await users.beto.put(`/sorteos/${eventId}/deseos/m-sofi/idea-6`, { text: 'Sexta' })).status).toBe(422);
    expect((await users.beto.put(`/sorteos/${eventId}/deseos/m-sofi/idea-2`, { text: 'x', url: 'http://inseguro.com' })).status).toBe(400);
  });

  it('se guarda cifrada', async () => {
    const raw = JSON.stringify(await allDocs('wishItems'));
    expect(raw).not.toContain('dinosaurios');
    expect(raw).not.toContain(PHOTO.slice(30));
  });

  it('pedir sugerencias envía un correo anónimo, una vez cada 24 horas (RF-56 a RF-58)', async () => {
    outbox.length = 0;
    const res = await users[giverFamilyOfSofi].post(`/sorteos/${eventId}/deseos/m-sofi/pedir-sugerencias`);
    expect(res.status).toBe(200);
    expect(outbox).toHaveLength(1);
    expect(outbox[0].to.sort()).toEqual(['Beto.Gomez@gmail.com', 'carla@gmail.com']);
    expect(outbox[0].text).toContain('Alguien que tiene como amigo secreto a Sofi Gómez');
    expect(outbox[0].text).not.toMatch(/Pérez|Ruiz|Ana|Dani|Luis|Teo/);

    const again = await users[giverFamilyOfSofi].post(`/sorteos/${eventId}/deseos/m-sofi/pedir-sugerencias`);
    expect(again.status).toBe(429);
    expect(again.body.details.availableAt).toBeTruthy();

    expect((await users[otherFamily].post(`/sorteos/${eventId}/deseos/m-sofi/pedir-sugerencias`)).status).toBe(403);
  });

  it('quitar un integrante obliga a sortear de nuevo y borra su lista', async () => {
    const detail = (await users.ana.get(`/sorteos/${eventId}`)).body;
    const families = detail.families.map((f) => (f.id === 'fb' ? { ...f, members: f.members.filter((m) => m.id !== 'm-sofi') } : f));
    const res = await users.ana.put(`/sorteos/${eventId}`, { ...detail, families });
    expect(res.body.status).toBe('volver_a_sortear');
    expect((await allDocs('wishItems')).filter((w) => w.memberId === 'm-sofi')).toHaveLength(0);
  });
});

describe('sorteo individual (sección 4.4)', () => {
  let soloId;
  const person = (id, name, email) => ({ id, name, guardianEmails: [email], members: [{ id: `m-${id}`, name }] });

  it('el organizador queda como primer participante', async () => {
    const res = await users.ana.post('/sorteos', { name: 'Oficina', mode: 'individual' });
    soloId = res.body.id;
    const detail = (await users.ana.get(`/sorteos/${soloId}`)).body;
    expect(detail.mode).toBe('individual');
    expect(detail.families).toEqual([{ id: expect.any(String), name: 'Ana', guardianEmails: ['ana@gmail.com'], members: [{ id: expect.any(String), name: 'Ana' }] }]);
  });

  it('invita a cada participante y espera a que todos ingresen', async () => {
    const detail = (await users.ana.get(`/sorteos/${soloId}`)).body;
    outbox.length = 0;
    const families = [
      detail.families[0],
      person('pb', 'Beto', 'betogomez@gmail.com'),
      person('pc', 'Carla', 'carla@gmail.com'),
      person('pd', 'Dani', 'dani@gmail.com'),
    ];
    const saved = await users.ana.put(`/sorteos/${soloId}`, { ...detail, families });
    expect(saved.status).toBe(200);
    expect(outbox).toHaveLength(3);
    expect(outbox[0].text).toContain('te agregó como participante');

    const blocked = await users.ana.post(`/sorteos/${soloId}/sortear`, { requestId: randomUUID() });
    expect(blocked.body.error).toBe('Faltan 3 participantes por ingresar a la aplicación.');
    expect(blocked.body.details).toContain('Carla todavía no ha ingresado.');

    for (const who of ['beto', 'carla', 'dani']) {
      const view = await users[who].get(`/sorteos/${soloId}/mi-familia`);
      expect(view.body.event.mode).toBe('individual');
      expect(view.body.family.members).toHaveLength(1);
    }
  });

  it('sortea: cada participante ve solo a quién le regala, sin regalarse a sí mismo', async () => {
    outbox.length = 0;
    const res = await users.ana.post(`/sorteos/${soloId}/sortear`, { requestId: randomUUID() });
    expect(res.body).toMatchObject({ drawNumber: 1, status: 'completado' });
    expect(outbox[0].bcc).toHaveLength(4);
    expect(outbox[0].text).toContain('Entra para ver a quién le regalas.');

    const edges = new Map();
    for (const who of ['ana', 'beto', 'carla', 'dani']) {
      const view = (await users[who].get(`/sorteos/${soloId}/mi-familia`)).body;
      expect(view.assignments).toHaveLength(1);
      const [a] = view.assignments;
      expect(a.giverId).toBe(view.family.members[0].id);
      expect(a.receiver.memberId).not.toBe(a.giverId);
      edges.set(a.giverId, a.receiver.memberId);
    }
    // Una sola cadena que pasa por los 4.
    const start = [...edges.keys()][0];
    const visited = new Set();
    for (let cur = start; !visited.has(cur); cur = edges.get(cur)) visited.add(cur);
    expect(visited.size).toBe(4);
  });

  it('un participante corrige su nombre (RF-43)', async () => {
    const view = (await users.carla.get(`/sorteos/${soloId}/mi-familia`)).body;
    const res = await users.carla.patch(`/sorteos/${soloId}/mi-familia`, { members: [{ id: view.family.members[0].id, name: 'Carla G.' }] });
    expect(res.status).toBe(200);
    const detail = (await users.ana.get(`/sorteos/${soloId}`)).body;
    expect(detail.families.find((f) => f.id === 'pc').name).toBe('Carla G.');
  });

  it('el tipo de sorteo no se puede cambiar después del sorteo (RF-38)', async () => {
    const detail = (await users.ana.get(`/sorteos/${soloId}`)).body;
    const res = await users.ana.put(`/sorteos/${soloId}`, { ...detail, mode: 'familias' });
    expect(res.status).toBe(409);
  });

  it('copiar un sorteo por familias como individual convierte a cada integrante en participante', async () => {
    const res = await users.ana.post('/sorteos', { name: 'Individual copiado', mode: 'individual', copyFrom: eventId });
    const copy = (await users.ana.get(`/sorteos/${res.body.id}`)).body;
    expect(copy.mode).toBe('individual');
    expect(copy.families.map((p) => p.name)).toEqual(['Ana', 'Ana Pérez', 'Luisito Pérez', 'Beto Gómez', 'Carla Gómez', 'Dani Ruiz', 'Teo Ruiz']);
    expect(copy.families.filter((p) => p.guardianEmails.length > 0)).toHaveLength(1); // solo el organizador

    // Antes del primer sorteo sí se puede volver a "por familias".
    const back = await users.ana.put(`/sorteos/${res.body.id}`, { ...copy, mode: 'familias' });
    expect(back.status).toBe(200);
    expect(back.body.mode).toBe('familias');
    await users.ana.del(`/sorteos/${res.body.id}`);
  });
});

describe('reutilizar y eliminar', () => {
  it('copia las familias de un sorteo propio, sin listas de deseos (RF-21)', async () => {
    const res = await users.ana.post('/sorteos', { name: 'Navidad 2027', copyFrom: eventId });
    const copy = (await users.ana.get(`/sorteos/${res.body.id}`)).body;
    expect(copy.families.map((f) => f.name)).toEqual(['Pérez', 'Gómez', 'Ruiz']);
    expect(copy.families[0].members[0].id).not.toBe('m-ana');
    expect(copy.status).toBe('sin_sortear');
    expect(copy.joinedFamilyIds).toEqual([copy.families[0].id]); // solo la del organizador

    const notMine = await users.beto.post('/sorteos', { name: 'Robo', copyFrom: eventId });
    expect(notMine.status).toBe(403);
  });

  it('elimina el sorteo y todo lo asociado (RF-31)', async () => {
    expect((await users.beto.del(`/sorteos/${eventId}`)).status).toBe(403);
    expect((await users.ana.del(`/sorteos/${eventId}`)).status).toBe(200);
    for (const collection of ['familyResults', 'wishItems', 'suggestionRequests', 'drawRuns']) {
      expect((await allDocs(collection)).filter((d) => d.eventId === eventId)).toHaveLength(0);
    }
    expect((await users.ana.get(`/sorteos/${eventId}/mi-familia`)).status).toBe(404);
  });
});
