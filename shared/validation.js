// Validaciones de la sección 4.2 de ESPECIFICACIONES.md, compartidas por el navegador y el servidor.
import { LIMITS } from './limits.js';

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

/** Errores que impiden GUARDAR el sorteo. */
export function validateForSave(data, ownerEmail) {
  const errors = [];
  const name = data.name?.trim() ?? '';
  if (!name) errors.push('El sorteo necesita un nombre.');
  else if (name.length > LIMITS.eventNameMax) errors.push(`El nombre del sorteo admite hasta ${LIMITS.eventNameMax} caracteres.`);
  if ((data.place ?? '').length > LIMITS.placeMax) errors.push(`El lugar admite hasta ${LIMITS.placeMax} caracteres.`);
  if (data.date && !/^\d{4}-\d{2}-\d{2}$/.test(data.date)) errors.push('La fecha no es válida.');
  if (data.budgetUsd != null && (!Number.isFinite(data.budgetUsd) || data.budgetUsd < 0 || data.budgetUsd > LIMITS.budgetMax)) {
    errors.push(`El presupuesto debe ser un monto entre 0 y ${LIMITS.budgetMax.toLocaleString('es')} dólares.`);
  }

  const total = countMembers(data.families);
  if (total > LIMITS.maxMembers) errors.push(`Hay ${total} integrantes; el máximo es ${LIMITS.maxMembers} por sorteo.`);

  const guardianFamily = new Map();
  const owner = ownerEmail ? normalizeEmail(ownerEmail) : null;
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
      if (!isValidEmail(raw)) {
        errors.push(`${label}: el correo "${raw}" no es válido.`);
      } else if (!isGmail(raw)) {
        errors.push(`${label}: el correo ${raw.trim()} no es de Gmail. Solo se aceptan cuentas @gmail.com.`);
      } else {
        const key = normalizeEmail(raw);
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
  return [...new Set(errors)];
}

/** Errores que impiden SORTEAR: los de guardar más las condiciones de la sección 4.2. */
export function validateForDraw(data, ownerEmail) {
  const errors = validateForSave(data, ownerEmail);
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
