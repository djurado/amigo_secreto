// Algoritmo del sorteo (sección 4.1 de ESPECIFICACIONES.md).
//
// Produce UNA sola cadena circular: chain[0] le regala a chain[1], chain[1] a chain[2], …,
// y chain[n-1] a chain[0]. Nunca quedan seguidos dos integrantes de la misma familia,
// incluido el cierre del círculo.

function shuffle(list, rng) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

/**
 * Orden aleatorio de familias, ponderado por cuántos integrantes les quedan
 * (equivale a elegir a una persona al azar). Excluye la familia `exclude`.
 */
function weightedFamilyOrder(counts, exclude, rng) {
  return [...counts]
    .filter(([family, count]) => count > 0 && family !== exclude)
    .map(([family, count]) => [family, Math.pow(rng(), 1 / count)])
    .sort((a, b) => b[1] - a[1])
    .map(([family]) => family);
}

/**
 * ¿Se pueden ubicar las `remaining` personas restantes entre alguien de `prevFamily`
 * y quien cierra el círculo (de `firstFamily`), sin dos de la misma familia seguidas?
 * Una familia con c integrantes necesita c casilleros no contiguos, y no puede usar
 * el primero si es la familia anterior ni el último si es la del inicio.
 */
function isFeasible(counts, remaining, prevFamily, firstFamily) {
  for (const [family, count] of counts) {
    if (count === 0) continue;
    const slots = remaining + 1 - (family === prevFamily ? 1 : 0) - (family === firstFamily ? 1 : 0);
    if (count > Math.floor(slots / 2)) return false;
  }
  return true;
}

/**
 * @param {{memberId: string, familyId: string}[]} participants
 * @param {() => number} rng  Fuente de azar (inyectable para pruebas).
 * @returns {{chain: typeof participants, discarded: number}}
 *   `discarded` cuenta las combinaciones descartadas al buscar la cadena (para el registro).
 */
export function drawChain(participants, rng = Math.random) {
  const n = participants.length;
  const groups = new Map();
  for (const p of participants) {
    if (!groups.has(p.familyId)) groups.set(p.familyId, []);
    groups.get(p.familyId).push(p);
  }
  if (groups.size < 2) throw new Error('Se necesitan al menos 2 familias con integrantes.');
  for (const members of groups.values()) shuffle(members, rng);

  const counts = new Map([...groups].map(([family, members]) => [family, members.length]));
  const chain = [];
  let discarded = 0;
  const take = (family) => {
    chain.push(groups.get(family).pop());
    counts.set(family, counts.get(family) - 1);
  };
  const undo = (family) => {
    groups.get(family).push(chain.pop());
    counts.set(family, counts.get(family) + 1);
    discarded++;
  };

  // Búsqueda con retroceso; la poda de isFeasible hace que casi nunca retroceda.
  const extend = (prevFamily, firstFamily, remaining) => {
    if (remaining === 0) return prevFamily !== firstFamily;
    for (const family of weightedFamilyOrder(counts, prevFamily, rng)) {
      take(family);
      if (isFeasible(counts, remaining - 1, family, firstFamily) && extend(family, firstFamily, remaining - 1)) return true;
      undo(family);
    }
    return false;
  };

  for (const family of weightedFamilyOrder(counts, null, rng)) {
    take(family);
    if (isFeasible(counts, n - 1, family, family) && extend(family, family, n - 1)) return { chain, discarded };
    undo(family);
  }
  throw new Error('No es posible armar la cadena: ninguna familia puede tener más de la mitad de los integrantes.');
}
