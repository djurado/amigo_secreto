// Tipos de sorteo (sección 4.4 de ESPECIFICACIONES.md), compartidos por el navegador y el servidor.
//
// Internamente los dos modos usan la misma forma de datos: una lista de "grupos", cada uno con
// correos responsables e integrantes. En el modo individual, cada grupo es UN participante:
// un integrante, un correo y el mismo nombre. Así el sorteo, el cifrado por grupo, los permisos y
// las listas de deseos funcionan igual en los dos modos.
import { LIMITS } from './limits.js';
import { nameKey, normalizeEmail } from './validation.js';

export const MODE_FAMILIES = 'familias';
export const MODE_INDIVIDUAL = 'individual';

export const modeOf = (data) => (data?.mode === MODE_INDIVIDUAL ? MODE_INDIVIDUAL : MODE_FAMILIES);
export const isIndividual = (data) => modeOf(data) === MODE_INDIVIDUAL;

/** Palabras que cambian según el modo. */
export const TERMS = {
  [MODE_FAMILIES]: { one: 'familia', many: 'familias', One: 'Familia', Many: 'Familias', all: 'todas' },
  [MODE_INDIVIDUAL]: { one: 'participante', many: 'participantes', One: 'Participante', Many: 'Participantes', all: 'todos' },
};
export const termsOf = (data) => TERMS[modeOf(data)];

/** Mínimo de grupos para sortear: con 2 participantes, cada uno sabría quién le regala. */
export const minGroups = (data) => (isIndividual(data) ? 3 : 2);

/** En el modo individual, el nombre del grupo es el del participante. */
export function syncParticipantNames(families) {
  return families.map((f) => (f.members.length === 1 ? { ...f, name: f.members[0].name } : f));
}

/**
 * Convierte familias en participantes (RF-38). Cada integrante pasa a ser un participante y
 * conserva su id, para no perder su lista de deseos.
 * - Si la familia tiene un solo integrante, este recibe el primer correo de la familia.
 * - En la familia del organizador, su correo va al integrante que se llama como él.
 * - Los demás quedan sin correo: el organizador los completa.
 * - Si dos integrantes de familias distintas se llaman igual, se les agrega el nombre de la familia.
 */
export function familiesToParticipants(families, { newId, ownerEmail, ownerName } = {}) {
  const owner = ownerEmail ? normalizeEmail(ownerEmail) : null;
  const ownerKey = nameKey(ownerName);
  const used = new Set();
  const uniqueName = (name, familyName) => {
    let candidate = name;
    if (used.has(nameKey(candidate))) candidate = `${name} (${familyName})`;
    for (let n = 2; used.has(nameKey(candidate)); n++) candidate = `${name} (${familyName} ${n})`;
    candidate = candidate.slice(0, LIMITS.memberNameMax);
    used.add(nameKey(candidate));
    return candidate;
  };

  const participants = [];
  for (const family of families) {
    const ownerEmailHere = family.guardianEmails.find((e) => owner && normalizeEmail(e) === owner);
    for (const member of family.members) {
      let email = null;
      if (family.members.length === 1) email = family.guardianEmails[0] ?? null;
      else if (ownerEmailHere && ownerKey && nameKey(member.name) === ownerKey) email = ownerEmailHere;
      const name = uniqueName(member.name, family.name);
      participants.push({ id: newId(), name, guardianEmails: email ? [email] : [], members: [{ id: member.id, name }] });
    }
  }
  return participants;
}

/** Convierte participantes en familias: cada participante pasa a ser una familia de una persona. */
export const participantsToFamilies = (participants) => participants.map((p) => ({ ...p, guardianEmails: [...p.guardianEmails], members: [...p.members] }));
