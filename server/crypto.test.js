import { beforeAll, describe, expect, it } from 'vitest';
import { decryptJSON, emailHash, encryptJSON, resetKeyCache } from './crypto.js';

beforeAll(() => {
  process.env.ENCRYPTION_KEY = Buffer.alloc(32, 1).toString('base64');
  resetKeyCache();
});

describe('cifrado (RNF-06)', () => {
  const value = { familia: 'Pérez', asignaciones: [{ da: 'Ana', recibe: 'Beto' }] };

  it('cifra y descifra', () => {
    const blob = encryptJSON(value, 'result:e1:f1');
    expect(decryptJSON(blob, 'result:e1:f1')).toEqual(value);
  });

  it('no deja texto legible', () => {
    const blob = encryptJSON(value, 'result:e1:f1');
    const raw = JSON.stringify(blob) + Buffer.from(blob.ct, 'base64').toString('latin1');
    expect(raw).not.toContain('Pérez');
    expect(raw).not.toContain('Beto');
  });

  it('usa un valor aleatorio distinto cada vez', () => {
    expect(encryptJSON(value, 'x').ct).not.toBe(encryptJSON(value, 'x').ct);
  });

  it('detecta alteraciones', () => {
    const blob = encryptJSON(value, 'result:e1:f1');
    const ct = Buffer.from(blob.ct, 'base64');
    ct[0] ^= 1;
    expect(() => decryptJSON({ ...blob, ct: ct.toString('base64') }, 'result:e1:f1')).toThrow(/integridad/);
  });

  it('impide descifrar los datos de una familia como si fueran de otra', () => {
    const blob = encryptJSON(value, 'result:e1:f1');
    expect(() => decryptJSON(blob, 'result:e1:f2')).toThrow(/integridad/);
  });

  it('falla con otra llave maestra', () => {
    const blob = encryptJSON(value, 'x');
    process.env.ENCRYPTION_KEY = Buffer.alloc(32, 2).toString('base64');
    resetKeyCache();
    expect(() => decryptJSON(blob, 'x')).toThrow(/integridad/);
    process.env.ENCRYPTION_KEY = Buffer.alloc(32, 1).toString('base64');
    resetKeyCache();
  });

  it('la huella de un correo es estable y no lo contiene', () => {
    expect(emailHash('ana@gmail.com')).toBe(emailHash('ana@gmail.com'));
    expect(emailHash('ana@gmail.com')).not.toBe(emailHash('beto@gmail.com'));
    expect(emailHash('ana@gmail.com')).not.toContain('ana');
  });
});
