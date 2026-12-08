import { describe, expect, it } from 'vitest';
import { isGmail, nameKey, normalizeEmail, validateForDraw, validateForSave } from './validation.js';

const base = () => ({
  name: 'Navidad 2026',
  date: '2026-12-24',
  place: '',
  budgetUsd: 25,
  families: [
    { id: 'a', name: 'Pérez', guardianEmails: ['ana@gmail.com'], members: [{ id: 'a1', name: 'Ana' }, { id: 'a2', name: 'Luis' }] },
    { id: 'b', name: 'Gómez', guardianEmails: ['beto@gmail.com', 'carla@gmail.com'], members: [{ id: 'b1', name: 'Beto' }, { id: 'b2', name: 'Carla' }] },
  ],
});

describe('normalizeEmail (RF-04)', () => {
  it('ignora mayúsculas, espacios, puntos y "+algo" en Gmail', () => {
    expect(normalizeEmail(' Juan.Perez+navidad@Gmail.com ')).toBe('juanperez@gmail.com');
    expect(normalizeEmail('juan.perez@googlemail.com')).toBe('juanperez@gmail.com');
  });
  it('no toca los puntos de otros dominios', () => {
    expect(normalizeEmail('juan.perez@espol.edu.ec')).toBe('juan.perez@espol.edu.ec');
  });
  it('solo acepta Gmail', () => {
    expect(isGmail('a.b@gmail.com')).toBe(true);
    expect(isGmail('a@googlemail.com')).toBe(true);
    expect(isGmail('a@espol.edu.ec')).toBe(false);
    expect(isGmail('no-es-correo')).toBe(false);
  });
});

describe('validateForSave', () => {
  it('acepta un sorteo correcto', () => {
    expect(validateForSave(base(), 'ana@gmail.com')).toEqual([]);
  });

  it('exige que el organizador sea responsable de una familia', () => {
    expect(validateForSave(base(), 'otro@gmail.com').join()).toContain('organizador');
    expect(validateForSave(base(), 'A.N.A@gmail.com')).toEqual([]);
  });

  it('rechaza correos que no son de Gmail', () => {
    const data = base();
    data.families[0].guardianEmails.push('ana@espol.edu.ec');
    expect(validateForSave(data, 'ana@gmail.com').join()).toContain('no es de Gmail');
  });

  it('rechaza un correo responsable de dos familias, aunque esté escrito distinto', () => {
    const data = base();
    data.families[1].guardianEmails = ['A.na@gmail.com'];
    expect(validateForSave(data, 'ana@gmail.com').join()).toContain('dos familias');
  });

  it('rechaza más de 2 responsables', () => {
    const data = base();
    data.families[1].guardianEmails.push('dani@gmail.com');
    expect(validateForSave(data, 'ana@gmail.com').join()).toContain('como máximo 2');
  });

  it('rechaza nombres repetidos en la misma familia, ignorando tildes y mayúsculas', () => {
    const data = base();
    data.families[0].members[1].name = ' ana ';
    expect(validateForSave(data, 'ana@gmail.com').join()).toContain('dos integrantes llamados');
    expect(nameKey('José  María')).toBe(nameKey('jose maría'));
  });

  it('permite el mismo nombre en familias distintas', () => {
    const data = base();
    data.families[1].members[0].name = 'Ana';
    expect(validateForSave(data, 'ana@gmail.com')).toEqual([]);
  });

  it('limita a 70 integrantes', () => {
    const data = base();
    data.families[0].members = Array.from({ length: 71 }, (_, i) => ({ id: `x${i}`, name: `P${i}` }));
    expect(validateForSave(data, 'ana@gmail.com').join()).toContain('el máximo es 70');
  });

  it('valida el presupuesto', () => {
    const data = base();
    data.budgetUsd = -5;
    expect(validateForSave(data, 'ana@gmail.com').join()).toContain('presupuesto');
  });
});

describe('validateForDraw', () => {
  it('exige correo responsable e integrantes en cada familia', () => {
    const data = base();
    data.families.push({ id: 'c', name: 'Vacía', guardianEmails: [], members: [] });
    const errors = validateForDraw(data, 'ana@gmail.com').join('\n');
    expect(errors).toContain('Vacía no tiene integrantes');
    expect(errors).toContain('Vacía no tiene correo responsable');
  });

  it('rechaza una familia con más de la mitad', () => {
    const data = base();
    data.families[0].members.push({ id: 'a3', name: 'Eva' });
    expect(validateForDraw(data, 'ana@gmail.com').join()).toContain('más de la mitad');
  });
});
