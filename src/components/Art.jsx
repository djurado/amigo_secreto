// Ilustraciones e íconos de la aplicación (paleta "Noche de invierno"). Todo es SVG dibujado aquí:
// no hay imágenes externas ni emojis.
import { useId } from 'react';
import { COLORS, giftParts, starPoints, winterScene } from '../art/winter.js';

const SCENES = new Map();
const sceneFor = (width) => {
  if (!SCENES.has(width)) SCENES.set(width, winterScene(width));
  return SCENES.get(width);
};
const svgId = (id) => id.replace(/[^a-zA-Z0-9_-]/g, '');

/** Regalo de la escena. */
function SceneGift(props) {
  const p = giftParts(props);
  return (
    <g>
      <rect x={p.box.x} y={p.box.y} width={p.box.w} height={p.box.h} rx="2" fill={props.color} />
      <rect x={p.shade.x} y={p.shade.y} width={p.shade.w} height={p.shade.h} fill="#000" opacity=".12" />
      <rect x={p.ribbonV.x} y={p.ribbonV.y} width={p.ribbonV.w} height={p.ribbonV.h} fill={COLORS.snow} />
      <rect x={p.ribbonH.x} y={p.ribbonH.y} width={p.ribbonH.w} height={p.ribbonH.h} fill={COLORS.snow} />
      {p.bows.map((b) => (
        <ellipse key={b.cx} cx={b.cx} cy={b.cy} rx="8" ry="5" fill="none" stroke={COLORS.snow} strokeWidth="3.5" />
      ))}
    </g>
  );
}

/**
 * Paisaje nevado de noche. `width` es el ancho del dibujo en unidades (el alto es 180):
 * 400 para cajas angostas, 1200 para franjas que cruzan la pantalla.
 */
export function WinterScene({ width = 400, className = '', snowing = false }) {
  const s = sceneFor(width);
  const sky = `sky-${svgId(useId())}`;
  return (
    <svg className={`scene ${className}`} viewBox={`0 0 ${s.width} ${s.height}`} preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id={sky} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={COLORS.night} />
          <stop offset="1" stopColor={COLORS.sky} />
        </linearGradient>
      </defs>
      <rect width={s.width} height={s.height} fill={`url(#${sky})`} />
      <circle cx={s.moon.cx} cy={s.moon.cy} r={s.moon.r} fill={COLORS.moon} />
      <circle cx={s.moon.cx + 6} cy={s.moon.cy - 4} r={s.moon.r - 2} fill={COLORS.night} />
      <g className={snowing ? 'snowfall' : undefined} fill={COLORS.snow} opacity=".75">
        {s.flakes.map((f, i) => (
          <circle key={i} cx={f.cx} cy={f.cy} r={f.r} />
        ))}
      </g>
      <path d={s.farHill} fill={COLORS.hillFar} />
      {s.trees.map((t, i) => (
        <g key={i}>
          <rect x={t.trunk.x} y={t.trunk.y} width={t.trunk.w} height={t.trunk.h} fill={COLORS.trunk} />
          {t.tiers.map((tier, j) => (
            <g key={j}>
              <path d={tier.body} fill={COLORS.tree} />
              <path d={tier.shade} fill={COLORS.treeShade} />
              <path d={tier.snow} fill="none" stroke={COLORS.snow} strokeWidth="2.6" strokeLinecap="round" opacity=".9" />
            </g>
          ))}
        </g>
      ))}
      <polygon points={s.star} fill={COLORS.gold} />
      <path d={s.nearHill} fill={COLORS.hillNear} />
      <ellipse cx={s.shadow.cx} cy={s.shadow.cy} rx={s.shadow.rx} ry={s.shadow.ry} fill="#000" opacity=".08" />
      {s.gifts.map((g) => (
        <SceneGift key={`${g.x},${g.y}`} {...g} />
      ))}
    </svg>
  );
}

/** Caja de regalo grande; abierta, con la tapa levantada y destellos (al revelar). */
export function GiftBox({ open = false, className = '' }) {
  const glow = `glow-${svgId(useId())}`;
  return (
    <svg className={`gift-box ${open ? 'open' : ''} ${className}`} viewBox="0 0 120 110" aria-hidden="true">
      {open && (
        <g className="gift-glow">
          <defs>
            <radialGradient id={glow} cx="50%" cy="70%" r="50%">
              <stop offset="0" stopColor={COLORS.gold} stopOpacity=".75" />
              <stop offset="1" stopColor={COLORS.gold} stopOpacity="0" />
            </radialGradient>
          </defs>
          <ellipse cx="60" cy="40" rx="56" ry="40" fill={`url(#${glow})`} />
          <polygon points={starPoints(24, 20, 6)} fill={COLORS.gold} />
          <polygon points={starPoints(98, 14, 5)} fill={COLORS.gold} />
          <polygon points={starPoints(62, 8, 4)} fill={COLORS.snow} />
        </g>
      )}
      <rect x="22" y="52" width="76" height="52" rx="5" fill={COLORS.red} />
      <rect x="74" y="52" width="24" height="52" fill="#000" opacity=".12" />
      <rect x="55" y="52" width="10" height="52" fill={COLORS.gold} />
      <g className="gift-lid">
        <rect x="16" y="38" width="88" height="16" rx="4" fill={COLORS.red} />
        <rect x="80" y="38" width="24" height="16" fill="#000" opacity=".1" />
        <rect x="55" y="38" width="10" height="16" fill={COLORS.gold} />
        <ellipse cx="48" cy="31" rx="12" ry="7" fill="none" stroke={COLORS.gold} strokeWidth="5" />
        <ellipse cx="72" cy="31" rx="12" ry="7" fill="none" stroke={COLORS.gold} strokeWidth="5" />
        <circle cx="60" cy="34" r="5" fill={COLORS.gold} />
      </g>
    </svg>
  );
}

function House({ x, lit }) {
  return (
    <g transform={`translate(${x} 0)`}>
      <rect x="6" y="20" width="32" height="26" rx="2" fill="#dde6f3" />
      <rect x="26" y="20" width="12" height="26" fill={COLORS.night} opacity=".08" />
      <path d="M2 22 L22 5 L42 22 Z" fill={COLORS.red} />
      <path d="M4.5 21 L22 6.6 L39.5 21" fill="none" stroke={COLORS.snow} strokeWidth="2.6" strokeLinejoin="round" />
      {lit && <circle cx="15" cy="30.5" r="9" fill={COLORS.gold} opacity=".35" />}
      <rect x="10" y="26" width="10" height="9" rx="1" fill={lit ? COLORS.gold : '#8597b3'} />
      <rect x="25" y="31" width="8" height="15" rx="1" fill={COLORS.night} />
    </g>
  );
}

/** Casitas que encienden la luz a medida que las familias (o participantes) ingresan. */
export function Houses({ total, lit, max = 10, label }) {
  const shown = Math.max(1, Math.min(total, max));
  const litShown = total > max ? Math.round((lit / total) * shown) : lit;
  return (
    <svg className="houses" viewBox={`0 0 ${shown * 44} 48`} preserveAspectRatio="xMinYMid meet" role="img" aria-label={label}>
      {Array.from({ length: shown }, (_, i) => (
        <House key={i} x={i * 44} lit={i < litShown} />
      ))}
    </svg>
  );
}

/** Logo: regalo dorado con cinta blanca. */
export function Logo() {
  return (
    <svg className="logo" viewBox="0 0 24 24" aria-hidden="true">
      <rect x="3" y="10" width="18" height="11" rx="2" fill={COLORS.gold} />
      <rect x="2" y="7" width="20" height="4" rx="1.5" fill={COLORS.gold} />
      <rect x="11" y="7" width="2" height="14" fill={COLORS.snow} />
      <path d="M12 7c-2-4-6-4-6-1.5S10 7 12 7zm0 0c2-4 6-4 6-1.5S14 7 12 7z" fill="none" stroke={COLORS.snow} strokeWidth="1.8" />
    </svg>
  );
}

const ICONS = {
  plus: <path d="M12 5v14M5 12h14" />,
  close: <path d="M6 6l12 12M18 6 6 18" />,
  check: <path d="M5 12.5 9.5 17 19 7" />,
  mail: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="m3.5 6.5 8.5 6.5 8.5-6.5" />
    </>
  ),
  refresh: <path d="M20 12a8 8 0 1 1-2.34-5.66M20 4v5h-5" />,
  trash: <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6" />,
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  edit: <path d="M4 20h4L19 9l-4-4L4 16v4ZM13.5 6.5l4 4" />,
  eye: (
    <>
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  eyeOff: <path d="M3 3l18 18M10.6 6.1A10 10 0 0 1 12 6c6.5 0 10 6 10 6a17 17 0 0 1-3.2 3.9M6.6 6.6A17 17 0 0 0 2 12s3.5 6 10 6a9.7 9.7 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2" />,
  camera: (
    <>
      <path d="M4 8h3l2-3h6l2 3h3v11H4Z" />
      <circle cx="12" cy="13" r="3.5" />
    </>
  ),
  link: <path d="M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1 1M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1-1" />,
  shuffle: <path d="M3 7h4l10 10h4M3 17h4L17 7h4M18 4l3 3-3 3M18 14l3 3-3 3" />,
  alert: <path d="M12 3 22 21H2L12 3ZM12 10v5M12 18h.01" />,
  gift: (
    <>
      <rect x="4" y="10" width="16" height="11" rx="1.5" />
      <path d="M3 7h18v3H3ZM12 7v14M12 7c-2-4-6-4-6-1.5S10 7 12 7Zm0 0c2-4 6-4 6-1.5S14 7 12 7Z" />
    </>
  ),
  users: (
    <>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20a6.5 6.5 0 0 1 13 0" />
      <circle cx="17" cy="9" r="2.5" />
      <path d="M16 14.2a5 5 0 0 1 5.5 5.8" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21a8 8 0 0 1 16 0" />
    </>
  ),
};

/** Ícono de línea; toma el color del texto. */
export function Icon({ name }) {
  return (
    <svg className="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {ICONS[name]}
    </svg>
  );
}
