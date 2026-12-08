// Recorte y compresión de fotos en el navegador (RF-52): máximo 1024 px por lado y ~300 KB.
import { LIMITS } from '../shared/limits.js';

export function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('No se pudo leer la imagen.'));
    reader.readAsDataURL(file);
  });
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('El archivo no es una imagen válida.'));
    img.src = src;
  });
}

const dataUrlBytes = (dataUrl) => Math.ceil(((dataUrl.length - dataUrl.indexOf(',') - 1) * 3) / 4);

/**
 * Recorta `src` al área `crop` (en píxeles de la imagen original), la reduce y la comprime
 * como JPEG hasta que pese como máximo LIMITS.photoMaxBytes.
 */
export async function cropAndCompress(src, crop) {
  const img = await loadImage(src);
  let scale = Math.min(1, LIMITS.photoMaxSide / Math.max(crop.width, crop.height));
  for (let round = 0; round < 8; round++) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(crop.width * scale));
    canvas.height = Math.max(1, Math.round(crop.height * scale));
    const context = canvas.getContext('2d');
    context.fillStyle = '#fff'; // fondo blanco para imágenes con transparencia
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(img, crop.x, crop.y, crop.width, crop.height, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.85, 0.75, 0.65, 0.55]) {
      const dataUrl = canvas.toDataURL('image/jpeg', quality);
      if (dataUrlBytes(dataUrl) <= LIMITS.photoMaxBytes) return dataUrl;
    }
    scale *= 0.8;
  }
  throw new Error('No se pudo reducir la foto lo suficiente. Recórtala más o elige otra.');
}

/** Primera imagen de un evento de pegar (copiar y pegar), o null. */
export function imageFromPaste(event) {
  for (const item of event.clipboardData?.items ?? []) {
    if (item.type.startsWith('image/')) return item.getAsFile();
  }
  return null;
}
