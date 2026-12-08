// Genera public/email-header.png, la imagen de cabecera de los correos, con el mismo paisaje
// que la aplicación (src/art/winter.js). Gmail no muestra SVG, por eso se convierte a PNG.
//
// Uso: node scripts/email-header.mjs   (necesita rsvg-convert: `brew install librsvg`)
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { COLORS, giftParts, winterScene } from '../src/art/winter.js';

const WIDTH = 650; // 650 x 180 unidades = proporción de 520 x 144 px
const s = winterScene(WIDTH);

const gift = (g) => {
  const p = giftParts(g);
  return [
    `<rect x="${p.box.x}" y="${p.box.y}" width="${p.box.w}" height="${p.box.h}" rx="2" fill="${g.color}"/>`,
    `<rect x="${p.shade.x}" y="${p.shade.y}" width="${p.shade.w}" height="${p.shade.h}" fill="#000" opacity=".12"/>`,
    `<rect x="${p.ribbonV.x}" y="${p.ribbonV.y}" width="${p.ribbonV.w}" height="${p.ribbonV.h}" fill="${COLORS.snow}"/>`,
    `<rect x="${p.ribbonH.x}" y="${p.ribbonH.y}" width="${p.ribbonH.w}" height="${p.ribbonH.h}" fill="${COLORS.snow}"/>`,
    ...p.bows.map((b) => `<ellipse cx="${b.cx}" cy="${b.cy}" rx="8" ry="5" fill="none" stroke="${COLORS.snow}" stroke-width="3.5"/>`),
  ].join('');
};

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${s.width} ${s.height}">
<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${COLORS.night}"/><stop offset="1" stop-color="${COLORS.sky}"/></linearGradient></defs>
<rect width="${s.width}" height="${s.height}" fill="url(#sky)"/>
<circle cx="${s.moon.cx}" cy="${s.moon.cy}" r="${s.moon.r}" fill="${COLORS.moon}"/>
<circle cx="${s.moon.cx + 6}" cy="${s.moon.cy - 4}" r="${s.moon.r - 2}" fill="${COLORS.night}"/>
<g fill="${COLORS.snow}" opacity=".75">${s.flakes.map((f) => `<circle cx="${f.cx}" cy="${f.cy}" r="${f.r}"/>`).join('')}</g>
<path d="${s.farHill}" fill="${COLORS.hillFar}"/>
${s.trees
  .map(
    (t) =>
      `<rect x="${t.trunk.x}" y="${t.trunk.y}" width="${t.trunk.w}" height="${t.trunk.h}" fill="${COLORS.trunk}"/>` +
      t.tiers
        .map(
          (tier) =>
            `<path d="${tier.body}" fill="${COLORS.tree}"/><path d="${tier.shade}" fill="${COLORS.treeShade}"/>` +
            `<path d="${tier.snow}" fill="none" stroke="${COLORS.snow}" stroke-width="2.6" stroke-linecap="round" opacity=".9"/>`,
        )
        .join(''),
  )
  .join('\n')}
<polygon points="${s.star}" fill="${COLORS.gold}"/>
<path d="${s.nearHill}" fill="${COLORS.hillNear}"/>
<ellipse cx="${s.shadow.cx}" cy="${s.shadow.cy}" rx="${s.shadow.rx}" ry="${s.shadow.ry}" fill="#000" opacity=".08"/>
${s.gifts.map(gift).join('\n')}
</svg>`;

const out = new URL('../public/email-header.png', import.meta.url);
const png = execFileSync('rsvg-convert', ['--width', '1040', '--height', '288', '--format', 'png'], { input: svg });
writeFileSync(out, png);
console.log(`Listo: ${out.pathname} (${png.length} bytes)`);
