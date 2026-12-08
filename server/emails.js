// Textos fijos de los tres correos (sección 5.6). Ninguno contiene asignaciones.
const escapeHtml = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const FOOTER = 'Este es un correo automático de Amigo Secreto; no respondas a este mensaje.';

function render(subject, paragraph, appUrl) {
  const text = `${paragraph}\n\nEntra aquí: ${appUrl}\n\n${FOOTER}`;
  const html = `<!doctype html><html lang="es"><body style="font-family:system-ui,sans-serif;color:#2b2420;max-width:520px;margin:auto;padding:24px">
<h2 style="color:#c0392b;margin:0 0 16px">🎁 Amigo Secreto</h2>
<p style="font-size:16px;line-height:1.5">${escapeHtml(paragraph)}</p>
<p style="margin:24px 0"><a href="${escapeHtml(appUrl)}" style="background:#c0392b;color:#fff;padding:12px 20px;border-radius:999px;text-decoration:none;font-weight:600">Abrir Amigo Secreto</a></p>
<p style="color:#7a6f68;font-size:12px">${FOOTER}</p></body></html>`;
  return { subject, text, html };
}

/** RF-61 */
export const addedToEvent = ({ organizerName, familyName, eventName, appUrl }) =>
  render(
    `Te agregaron al sorteo "${eventName}"`,
    `${organizerName} te agregó como responsable de la familia ${familyName} en el sorteo "${eventName}". ` +
      'Entra con tu cuenta de Gmail para ver los detalles.',
    appUrl,
  );

/** RF-62 */
export const drawDone = ({ drawNumber, eventName, appUrl }) =>
  render(
    drawNumber > 1 ? `Se repitió el sorteo de "${eventName}"` : `Ya se hizo el sorteo de "${eventName}"`,
    `Ya se realizó el sorteo #${drawNumber} de "${eventName}". Entra para ver a quién le regala cada integrante de tu familia.`,
    appUrl,
  );

/** RF-63: anónimo, no dice quién lo pidió. */
export const suggestionRequest = ({ memberName, eventName, appUrl }) =>
  render(
    `Piden ideas para la lista de deseos de ${memberName}`,
    `Alguien que tiene como amigo secreto a ${memberName} en el sorteo "${eventName}" te pide que agregues ideas a su lista de deseos.`,
    appUrl,
  );
