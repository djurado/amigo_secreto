import { describe, expect, it } from 'vitest';
import { familiesToParticipants, participantsToFamilies } from './modes.js';
import { validateForDraw, validateForSave } from './validation.js';

let n = 0;
const newId = () => `id-${++n}`;
const participant = (id, name, email) => ({ id, name, guardianEmails: email ? [email] : [], members: [{ id: `m-${id}`, name }] });
const individual = (participants) => ({ mode: 'individual', name: 'Oficina', families: participants });

describe('modo individual (sección 4.4)', () => {
  const base = [participant('a', 'Ana', 'ana@gmail.com'), participant('b', 'Beto', 'beto@gmail.com'), participant('c', 'Caro', 'caro@gmail.com')];

  it('acepta participantes válidos', () => {
    expect(validateForDraw(individual(base), 'ana@gmail.com')).toEqual([]);
  });

  it('exige correo a cada participante para sortear, pero permite guardar sin él', () => {
    const data = individual([...base.slice(0, 2), participant('c', 'Caro', null)]);
    expect(validateForSave(data, 'ana@gmail.com')).toEqual([]);
    expect(validateForDraw(data, 'ana@gmail.com')).toEqual(['Caro no tiene correo.']);
  });

  it('no permite correos ni nombres repetidos entre participantes', () => {
    const data = individual([...base, participant('d', 'caro ', 'Ca.Ro@gmail.com')]);
    const errors = validateForSave(data, 'ana@gmail.com');
    expect(errors).toContain('Hay dos participantes llamados "caro".');
    expect(errors.some((e) => e.includes('está en dos participantes'))).toBe(true);
  });

  it('exige al menos 3 participantes y que el organizador participe', () => {
    expect(validateForDraw(individual(base.slice(0, 2)), 'ana@gmail.com')).toContain('Se necesitan al menos 3 participantes.');
    expect(validateForSave(individual(base), 'otro@gmail.com')).toContain('Tu correo debe ser el de uno de los participantes, porque eres el organizador.');
  });

  it('cada participante es una sola persona con un solo correo', () => {
    const two = { ...participant('d', 'Dani', 'dani@gmail.com'), guardianEmails: ['dani@gmail.com', 'otro@gmail.com'] };
    expect(validateForSave(individual([...base, two]), 'ana@gmail.com')).toContain('Dani: cada participante tiene un solo correo.');
  });
});

describe('cambio de tipo de sorteo (RF-38)', () => {
  const families = [
    { id: 'f1', name: 'Pérez', guardianEmails: ['ana@gmail.com', 'pepe@gmail.com'], members: [{ id: 'm1', name: 'Ana' }, { id: 'm2', name: 'Luis' }] },
    { id: 'f2', name: 'Gómez', guardianEmails: ['beto@gmail.com'], members: [{ id: 'm3', name: 'Beto' }] },
    { id: 'f3', name: 'Ruiz', guardianEmails: ['dani@gmail.com'], members: [{ id: 'm4', name: 'Luis' }, { id: 'm5', name: 'Teo' }] },
  ];

  it('cada integrante pasa a ser participante y conserva su id', () => {
    const result = familiesToParticipants(families, { newId, ownerEmail: 'ana@gmail.com', ownerName: 'Ana' });
    expect(result.map((p) => p.members[0].id)).toEqual(['m1', 'm2', 'm3', 'm4', 'm5']);
    expect(result.map((p) => p.name)).toEqual(['Ana', 'Luis', 'Beto', 'Luis (Ruiz)', 'Teo']);
    // Correos: el organizador por su nombre y las familias de una sola persona; los demás quedan vacíos.
    expect(result.map((p) => p.guardianEmails)).toEqual([['ana@gmail.com'], [], ['beto@gmail.com'], [], []]);
    result.forEach((p) => expect(p.name).toBe(p.members[0].name));
  });

  it('cada participante pasa a ser una familia de una persona', () => {
    const back = participantsToFamilies([participant('a', 'Ana', 'ana@gmail.com')]);
    expect(back).toEqual([{ id: 'a', name: 'Ana', guardianEmails: ['ana@gmail.com'], members: [{ id: 'm-a', name: 'Ana' }] }]);
  });
});
