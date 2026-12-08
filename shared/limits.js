// Límites definidos en ESPECIFICACIONES.md. Se usan en el navegador y en el servidor.
export const LIMITS = Object.freeze({
  maxMembers: 70, // RNF-05
  maxGuardians: 2, // por familia
  maxWishes: 5, // RF-50
  wishTextMax: 300, // RF-51
  urlMax: 500,
  photoMaxBytes: 300 * 1024, // RF-52 (imagen ya comprimida)
  photoMaxChars: 450_000, // la misma foto codificada como texto (data URL)
  photoMaxSide: 1024,
  eventNameMax: 80,
  familyNameMax: 60,
  memberNameMax: 60,
  placeMax: 120,
  budgetMax: 100_000,
  drawTimeoutMs: 55_000, // margen bajo el máximo de 60 s de la función
  drawMaxAttempts: 3,
  drawLockMs: 70_000,
  slowDrawMs: 5_000, // RF-33
  suggestionCooldownMs: 24 * 60 * 60 * 1000, // RF-58
});
