// Textos fijos de los tres correos (sección 5.6). Ninguno contiene asignaciones.
const escapeHtml = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const FOOTER = 'Este es un correo automático de Amigo Secreto; no respondas a este mensaje.';

// `link` lleva directo al sorteo; antes de verlo, la aplicación pide entrar con Gmail.
function render(subject, paragraph, link) {
  const text = `${paragraph}\n\nEntra aquí: ${link}\n\n${FOOTER}`;
  const html = `<!doctype html><html lang="es"><body style="font-family:system-ui,sans-serif;color:#2b2420;max-width:520px;margin:auto;padding:24px">
<h2 style="color:#c0392b;margin:0 0 16px">🎁 Amigo Secreto</h2>
<p style="font-size:16px;line-height:1.5">${escapeHtml(paragraph)}</p>
<p style="margin:24px 0"><a href="${escapeHtml(link)}" style="background:#c0392b;color:#fff;padding:12px 20px;border-radius:999px;text-decoration:none;font-weight:600">Abrir Amigo Secreto</a></p>
<p style="color:#7a6f68;font-size:12px">${FOOTER}</p></body></html>`;
  return { subject, text, html };
}

/** RF-61 */
export const addedToEvent = ({ organizerName, familyName, eventName, individual = false, link }) =>
  render(
    `Te agregaron al sorteo "${eventName}"`,
    individual
      ? `${organizerName} te agregó como participante en el sorteo "${eventName}". ` +
          'Entra con tu cuenta de Gmail para confirmar que participas: el sorteo se hará cuando todos los participantes hayan ingresado.'
      : `${organizerName} te agregó como responsable de la familia ${familyName} en el sorteo "${eventName}". ` +
          'Entra con tu cuenta de Gmail para confirmar que tu familia participa: el sorteo se hará cuando todas las familias hayan ingresado.',
    link,
  );

/** RF-62 */
export const drawDone = ({ drawNumber, eventName, individual = false, link }) =>
  render(
    drawNumber > 1 ? `Se repitió el sorteo de "${eventName}"` : `Ya se hizo el sorteo de "${eventName}"`,
    `Ya se realizó el sorteo #${drawNumber} de "${eventName}". ` +
      (individual ? 'Entra para ver a quién le regalas.' : 'Entra para ver a quién le regala cada integrante de tu familia.'),
    link,
  );

/** RF-63: anónimo, no dice quién lo pidió. */
export const suggestionRequest = ({ memberName, eventName, individual = false, link }) =>
  render(
    individual ? 'Piden ideas para tu lista de deseos' : `Piden ideas para la lista de deseos de ${memberName}`,
    individual
      ? `Alguien que te tiene como amigo secreto en el sorteo "${eventName}" te pide que agregues ideas a tu lista de deseos.`
      : `Alguien que tiene como amigo secreto a ${memberName} en el sorteo "${eventName}" te pide que agregues ideas a su lista de deseos.`,
    link,
  );
