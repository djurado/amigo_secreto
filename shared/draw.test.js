import { describe, expect, it } from 'vitest';
import { drawChain } from './draw.js';
import { validateForDraw } from './validation.js';

function makeFamilies(sizes) {
  return sizes.map((size, f) => ({
    id: `f${f}`,
    name: `Familia ${f}`,
    guardianEmails: [`resp${f}@gmail.com`],
    members: Array.from({ length: size }, (_, m) => ({ id: `m${f}_${m}`, name: `Persona ${m}` })),
  }));
}

const participantsOf = (families) =>
  families.flatMap((f) => f.members.map((m) => ({ memberId: m.id, familyId: f.id })));

function assertValidChain(chain, participants) {
  expect(chain).toHaveLength(participants.length);
  expect(new Set(chain.map((p) => p.memberId)).size).toBe(participants.length); // R1
  chain.forEach((giver, i) => {
    const receiver = chain[(i + 1) % chain.length];
    expect(giver.memberId).not.toBe(receiver.memberId); // R2
    expect(giver.familyId).not.toBe(receiver.familyId); // R3 (incluido el cierre, R4)
  });
}

// Búsqueda exhaustiva: ¿existe algún círculo válido? (solo para casos chicos)
function existsCycle(participants) {
  const [first, ...rest] = participants;
  const used = new Array(rest.length).fill(false);
  const go = (prev, depth) => {
    if (depth === rest.length) return prev.familyId !== first.familyId;
    for (let i = 0; i < rest.length; i++) {
      if (used[i] || rest[i].familyId === prev.familyId) continue;
      used[i] = true;
      if (go(rest[i], depth + 1)) return true;
      used[i] = false;
    }
    return false;
  };
  return go(first, 0);
}

describe('drawChain', () => {
  it('arma una cadena única y válida en un caso típico', () => {
    const participants = participantsOf(makeFamilies([4, 3, 5, 2]));
    for (let i = 0; i < 200; i++) assertValidChain(drawChain(participants).chain, participants);
  });

  it('funciona en el caso límite (una familia con exactamente la mitad)', () => {
    const participants = participantsOf(makeFamilies([5, 2, 3]));
    for (let i = 0; i < 200; i++) assertValidChain(drawChain(participants).chain, participants);
  });

  it('coincide con la búsqueda exhaustiva y con validateForDraw', () => {
    for (let trial = 0; trial < 400; trial++) {
      const numFamilies = 2 + Math.floor(Math.random() * 3);
      const sizes = Array.from({ length: numFamilies }, () => 1 + Math.floor(Math.random() * 4));
      if (sizes.reduce((a, b) => a + b) > 9) continue;
      const families = makeFamilies(sizes);
      const participants = participantsOf(families);
      const possible = existsCycle(participants);
      const data = { name: 'Prueba', families };
      expect(validateForDraw(data, 'resp0@gmail.com').length === 0, `tamaños ${sizes}`).toBe(possible);
      if (possible) assertValidChain(drawChain(participants).chain, participants);
      else expect(() => drawChain(participants)).toThrow();
    }
  });

  it('es aleatorio (R5)', () => {
    const participants = participantsOf(makeFamilies([3, 3, 3]));
    const results = new Set();
    for (let i = 0; i < 100; i++) results.add(drawChain(participants).chain.map((p) => p.memberId).join());
    expect(results.size).toBeGreaterThan(10);
  });

  it('resuelve el máximo de 70 integrantes en milisegundos', () => {
    const participants = participantsOf(makeFamilies([35, 10, 10, 8, 7]));
    const start = performance.now();
    const { chain } = drawChain(participants);
    expect(performance.now() - start).toBeLessThan(200);
    assertValidChain(chain, participants);
  });

  it('rechaza una sola familia', () => {
    expect(() => drawChain(participantsOf(makeFamilies([4])))).toThrow();
  });
});
