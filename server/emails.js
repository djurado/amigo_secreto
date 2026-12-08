// Textos fijos de los tres correos (sección 5.6). Ninguno contiene asignaciones.
const escapeHtml = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const FOOTER = 'Este es un correo automático de Amigo Secreto; no respondas a este mensaje.';

// `link` lleva directo al sorteo; antes de verlo, la aplicación pide entrar con Gmail.
// Diseño "Noche de invierno": la cabecera es public/email-header.png, servida por la misma
// aplicación (Gmail no muestra SVG). Si el correo se ve sin imágenes, el texto basta solo.
function render(subject, paragraph, link) {
  const text = `${paragraph}\n\nEntra aquí: ${link}\n\n${FOOTER}`;
  const header = `${new URL(link).origin}/email-header.png`;
  const html = `<!doctype html><html lang="es"><body style="margin:0;padding:24px 12px;background:#edf3fa;font-family:'Nunito Sans',Arial,sans-serif;color:#14213a">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #d6e0ee">
<tr><td style="background:#0b1d3a;line-height:0"><img src="${escapeHtml(header)}" width="520" height="144" alt="" style="display:block;width:100%;max-width:520px;height:auto;border:0"></td></tr>
<tr><td style="padding:24px 24px 8px">
<h1 style="margin:0 0 14px;font-family:'Josefin Sans','Trebuchet MS',Arial,sans-serif;font-size:24px;line-height:1.2;color:#0b1d3a">Amigo Secreto</h1>
<p style="margin:0;font-size:16px;line-height:1.55">${escapeHtml(paragraph)}</p>
<p style="margin:24px 0"><a href="${escapeHtml(link)}" style="display:inline-block;background:#e63946;color:#ffffff;padding:12px 22px;border-radius:12px;text-decoration:none;font-weight:700">Abrir Amigo Secreto</a></p>
</td></tr>
<tr><td style="padding:14px 24px 20px;border-top:1px solid #dde6f3;color:#5a6884;font-size:12px">${FOOTER}</td></tr>
</table></body></html>`;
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
