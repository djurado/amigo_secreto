// Geometría del paisaje "Noche de invierno": cielo nocturno, colinas nevadas, árboles con nieve,
// una estrella, la luna y regalos. Son datos puros (sin React) para que los use tanto la aplicación
// (src/components/Art.jsx) como el script que genera la cabecera de los correos
// (scripts/email-header.mjs).

export const COLORS = {
  night: '#0b1d3a',
  sky: '#2c5689',
  hillNear: '#edf3fa', // igual al fondo de la app: la nieve se funde con la página
  hillFar: '#c9d9ec',
  tree: '#4aa391',
  treeShade: '#33806f',
  trunk: '#7a4a2e',
  red: '#e63946',
  gold: '#f2c14e',
  snow: '#ffffff',
  moon: '#f6f1dc',
};

export const SCENE_HEIGHT = 180;

/** Generador pseudoaleatorio con semilla: el dibujo sale igual en cada carga. */
function seeded(seed) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

const round = (n) => Math.round(n * 10) / 10;

/** Árbol de tres niveles con su lado en sombra y un borde de nieve en cada nivel. */
function tree(x, base, h) {
  const w = h * 0.36;
  const tiers = [];
  for (let i = 0; i < 3; i++) {
    const top = round(base - h + i * h * 0.24);
    const bot = round(top + h * 0.42);
    const ww = round(w * (0.62 + i * 0.22));
    tiers.push({
      body: `M${x},${top} L${x + ww},${bot} Q${x},${bot + 7} ${x - ww},${bot} Z`,
      shade: `M${x},${top} L${x + ww},${bot} Q${round(x + ww / 2)},${bot + 5} ${x},${bot + 6} Z`,
      snow: `M${x - ww + 2},${bot - 1} Q${x},${bot + 6} ${x + ww - 2},${bot - 1}`,
    });
  }
  return { trunk: { x: round(x - h * 0.04), y: round(base - h * 0.12), w: round(h * 0.08), h: round(h * 0.14) }, tiers };
}

/** Estrella de cinco puntas como lista de puntos para <polygon>. */
export function starPoints(x, y, r) {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.45 : r;
    pts.push(`${round(x + rr * Math.cos(a))},${round(y + rr * Math.sin(a))}`);
  }
  return pts.join(' ');
}

/** Colina ondulada a lo ancho de toda la escena. */
function hill(width, y0, amp, step) {
  let d = `M0,${y0} Q${step / 2},${y0 - amp} ${step},${y0 - amp / 4}`;
  let up = false;
  for (let x = step * 2; x < width + step; x += step) {
    d += ` T${x},${up ? y0 - amp / 4 : y0 + amp / 6}`;
    up = !up;
  }
  return `${d} V${SCENE_HEIGHT} H0 Z`;
}

/**
 * Escena de `width` unidades de ancho por 180 de alto, con los regalos al centro.
 * Escenas más anchas agregan más árboles a los lados.
 */
export function winterScene(width = 400) {
  const cx = width / 2;
  const rand = seeded(17 + Math.round(width));

  const flakes = Array.from({ length: Math.round(width / 12) }, () => ({
    cx: round(rand() * width),
    cy: round(rand() * 118),
    r: round(0.8 + rand() * 1.9),
  }));

  // Árboles junto a los regalos: el más alto lleva la estrella.
  const trees = [
    tree(cx - 156, 150, 92),
    tree(cx - 108, 154, 58),
    tree(cx + 112, 152, 104),
    tree(cx + 158, 160, 54),
  ];
  // En escenas anchas, más árboles hacia los bordes.
  for (let x = cx + 250; x < width + 40; x += 90 + rand() * 60) trees.push(tree(round(x), round(150 + rand() * 10), round(50 + rand() * 50)));
  for (let x = cx - 250; x > -40; x -= 90 + rand() * 60) trees.push(tree(round(x), round(150 + rand() * 10), round(50 + rand() * 50)));

  const gifts = [
    { x: cx - 46, y: 128, w: 48, h: 34, color: COLORS.red, bow: false }, // lleva otro regalo encima
    { x: cx + 6, y: 112, w: 40, h: 50, color: COLORS.gold },
    { x: cx - 34, y: 104, w: 26, h: 24, color: COLORS.gold },
  ];

  return {
    width,
    height: SCENE_HEIGHT,
    moon: { cx: cx - 64, cy: 42, r: 13 },
    flakes,
    farHill: hill(width, 128, 26, 200),
    nearHill: hill(width, 156, 20, 240),
    trees,
    star: starPoints(cx + 112, 46, 9),
    shadow: { cx: cx, cy: 163, rx: 62, ry: 6 },
    gifts,
  };
}

/** Partes de un regalo: caja, sombra, cintas y moño. */
export function giftParts({ x, y, w, h, bow = true }) {
  return {
    box: { x, y, w, h },
    shade: { x: round(x + w * 0.62), y, w: round(w * 0.38), h },
    ribbonV: { x: round(x + w / 2 - 3), y, w: 6, h },
    ribbonH: { x, y: round(y + h * 0.38), w, h: 6 },
    bows: bow
      ? [
          { cx: round(x + w / 2 - 7), cy: y - 4 },
          { cx: round(x + w / 2 + 7), cy: y - 4 },
        ]
      : [],
  };
}
