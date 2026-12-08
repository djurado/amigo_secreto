// Validaciones de la sección 4.2 de ESPECIFICACIONES.md, compartidas por el navegador y el servidor.
import { LIMITS } from './limits.js';
import { isIndividual, minGroups } from './modes.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Normaliza un correo como lo hace Gmail (RF-04): minúsculas, sin puntos ni "+algo"
 * en la parte local, y googlemail.com equivale a gmail.com.
 */
export function normalizeEmail(raw) {
  const email = String(raw ?? '').trim().toLowerCase();
  const at = email.lastIndexOf('@');
  if (at < 1) return email;
  let local = email.slice(0, at);
  let domain = email.slice(at + 1);
  if (domain === 'googlemail.com') domain = 'gmail.com';
  if (domain === 'gmail.com') local = local.split('+')[0].replaceAll('.', '');
  return `${local}@${domain}`;
}

export const isValidEmail = (raw) => EMAIL_RE.test(String(raw ?? '').trim());

export const isGmail = (raw) => isValidEmail(raw) && normalizeEmail(raw).endsWith('@gmail.com');

/** Clave para comparar nombres: ignora mayúsculas, tildes y espacios repetidos. */
export const nameKey = (name) =>
  String(name ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

export const countMembers = (families) => families.reduce((n, f) => n + f.members.length, 0);

const familyLabel = (family, i) => family.name?.trim() || `Familia #${i + 1}`;
const participantLabel = (p, i) => p.members?.[0]?.name?.trim() || `Participante #${i + 1}`;

function validateEventBasics(data, errors) {
  const name = data.name?.trim() ?? '';
  if (!name) errors.push('El sorteo necesita un nombre.');
  else if (name.length > LIMITS.eventNameMax) errors.push(`El nombre del sorteo admite hasta ${LIMITS.eventNameMax} caracteres.`);
  if ((data.place ?? '').length > LIMITS.placeMax) errors.push(`El lugar admite hasta ${LIMITS.placeMax} caracteres.`);
  if (data.date && !/^\d{4}-\d{2}-\d{2}$/.test(data.date)) errors.push('La fecha no es válida.');
  if (data.budgetUsd != null && (!Number.isFinite(data.budgetUsd) || data.budgetUsd < 0 || data.budgetUsd > LIMITS.budgetMax)) {
    errors.push(`El presupuesto debe ser un monto entre 0 y ${LIMITS.budgetMax.toLocaleString('es')} dólares.`);
  }
}

/** Revisa un correo; devuelve su forma normalizada si es un Gmail válido. */
function checkEmail(raw, label, errors) {
  if (!isValidEmail(raw)) {
    errors.push(`${label}: el correo "${raw}" no es válido.`);
    return null;
  }
  if (!isGmail(raw)) {
    errors.push(`${label}: el correo ${raw.trim()} no es de Gmail. Solo se aceptan cuentas @gmail.com.`);
    return null;
  }
  return normalizeEmail(raw);
}

function validateFamilies(data, owner, errors) {
  const total = countMembers(data.families);
  if (total > LIMITS.maxMembers) errors.push(`Hay ${total} integrantes; el máximo es ${LIMITS.maxMembers} por sorteo.`);

  const guardianFamily = new Map();
  let ownerFound = false;

  data.families.forEach((family, i) => {
    const label = familyLabel(family, i);
    const familyName = family.name?.trim() ?? '';
    if (!familyName) errors.push(`La familia #${i + 1} no tiene nombre.`);
    else if (familyName.length > LIMITS.familyNameMax) errors.push(`${label}: el nombre admite hasta ${LIMITS.familyNameMax} caracteres.`);

    if (family.guardianEmails.length > LIMITS.maxGuardians) {
      errors.push(`${label}: puede tener como máximo ${LIMITS.maxGuardians} correos responsables.`);
    }
    for (const raw of family.guardianEmails) {
      const key = checkEmail(raw, label, errors);
      if (!key) continue;
      if (guardianFamily.has(key)) {
        const other = guardianFamily.get(key);
        errors.push(
          other === label
            ? `${label}: el correo ${raw.trim()} está repetido.`
            : `El correo ${raw.trim()} es responsable de dos familias (${other} y ${label}).`,
        );
      } else {
        guardianFamily.set(key, label);
      }
      if (key === owner) ownerFound = true;
    }

    const seenNames = new Set();
    family.members.forEach((member, j) => {
      const memberName = member.name?.trim() ?? '';
      if (!memberName) {
        errors.push(`${label}, integrante #${j + 1}: falta el nombre.`);
        return;
      }
      if (memberName.length > LIMITS.memberNameMax) {
        errors.push(`${label}: el nombre "${memberName.slice(0, 20)}…" admite hasta ${LIMITS.memberNameMax} caracteres.`);
      }
      const key = nameKey(memberName);
      if (seenNames.has(key)) errors.push(`${label}: hay dos integrantes llamados "${memberName}".`);
      seenNames.add(key);
    });
  });

  if (owner && !ownerFound) errors.push('Tu correo debe ser responsable de una de las familias, porque eres el organizador.');
}

/** Modo individual (sección 4.4): cada participante tiene un nombre y un Gmail propio, sin repetir. */
function validateParticipants(data, owner, errors) {
  const total = data.families.length;
  if (total > LIMITS.maxMembers) errors.push(`Hay ${total} participantes; el máximo es ${LIMITS.maxMembers} por sorteo.`);

  const byEmail = new Map();
  const byName = new Set();
  let ownerFound = false;

  data.families.forEach((p, i) => {
    const label = participantLabel(p, i);
    if (p.members.length !== 1) errors.push(`${label}: cada participante es una sola persona.`);
    const name = p.members[0]?.name?.trim() ?? '';
    if (!name) errors.push(`El participante #${i + 1} no tiene nombre.`);
    else {
      if (name.length > LIMITS.memberNameMax) errors.push(`${label}: el nombre admite hasta ${LIMITS.memberNameMax} caracteres.`);
      const key = nameKey(name);
      if (byName.has(key)) errors.push(`Hay dos participantes llamados "${name}".`);
      byName.add(key);
    }

    if (p.guardianEmails.length > 1) errors.push(`${label}: cada participante tiene un solo correo.`);
    for (const raw of p.guardianEmails) {
      const key = checkEmail(raw, label, errors);
      if (!key) continue;
      if (byEmail.has(key)) errors.push(`El correo ${raw.trim()} está en dos participantes (${byEmail.get(key)} y ${label}).`);
      else byEmail.set(key, label);
      if (key === owner) ownerFound = true;
    }
  });

  if (owner && !ownerFound) errors.push('Tu correo debe ser el de uno de los participantes, porque eres el organizador.');
}

/** Errores que impiden GUARDAR el sorteo. */
export function validateForSave(data, ownerEmail) {
  const errors = [];
  validateEventBasics(data, errors);
  const owner = ownerEmail ? normalizeEmail(ownerEmail) : null;
  if (isIndividual(data)) validateParticipants(data, owner, errors);
  else validateFamilies(data, owner, errors);
  return [...new Set(errors)];
}

/** Errores que impiden SORTEAR: los de guardar más las condiciones de la sección 4.2. */
export function validateForDraw(data, ownerEmail) {
  const errors = validateForSave(data, ownerEmail);

  if (isIndividual(data)) {
    data.families.forEach((p, i) => {
      if (p.guardianEmails.length === 0) errors.push(`${participantLabel(p, i)} no tiene correo.`);
    });
    if (data.families.length < minGroups(data)) errors.push(`Se necesitan al menos ${minGroups(data)} participantes.`);
    return [...new Set(errors)];
  }

  data.families.forEach((family, i) => {
    const label = familyLabel(family, i);
    if (family.members.length === 0) errors.push(`${label} no tiene integrantes.`);
    if (family.guardianEmails.length === 0) errors.push(`${label} no tiene correo responsable.`);
  });

  const withMembers = data.families.filter((f) => f.members.length > 0);
  if (withMembers.length < 2) {
    errors.push('Se necesitan al menos 2 familias con integrantes.');
  } else {
    const total = countMembers(withMembers);
    const biggest = withMembers.reduce((a, b) => (b.members.length > a.members.length ? b : a));
    const limit = Math.floor(total / 2);
    if (biggest.members.length > limit) {
      errors.push(
        `La familia "${biggest.name.trim()}" tiene ${biggest.members.length} de ${total} integrantes. ` +
          `Ninguna familia puede tener más de la mitad del total (${limit}); agrega integrantes a otras familias.`,
      );
    }
  }
  return [...new Set(errors)];
}
