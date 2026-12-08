// Envío de correos con la cuenta de Gmail dedicada a la aplicación (sección 8.2).
// En desarrollo y pruebas, sin credenciales, los correos se simulan.
import nodemailer from 'nodemailer';
import { isDev } from './env.js';

/** En pruebas (MAIL_MODE=memory) los correos quedan aquí en lugar de enviarse. */
export const outbox = [];

let transporter = null;

function getTransporter() {
  const user = process.env.GMAIL_USER;
  const pass = process.env.GMAIL_APP_PASSWORD;
  if (!user || !pass) return null;
  transporter ??= nodemailer.createTransport({ service: 'gmail', auth: { user, pass } });
  return transporter;
}

/** Envía un correo. Devuelve cuántos destinatarios tuvo. Lanza un Error si falla. */
export async function sendMail({ to = [], bcc = [], subject, text, html }) {
  const recipients = to.length + bcc.length;
  if (recipients === 0) return 0;

  if (process.env.MAIL_MODE === 'memory') {
    outbox.push({ to, bcc, subject, text });
    return recipients;
  }
  const t = getTransporter();
  if (!t) {
    if (isDev()) {
      // Solo el asunto y la cantidad: nunca el contenido.
      console.info(`[correo simulado] "${subject}" → ${recipients} destinatario(s)`);
      return recipients;
    }
    throw new Error('El envío de correos no está configurado.');
  }
  await t.sendMail({
    from: `"Amigo Secreto" <${process.env.GMAIL_USER}>`,
    to: to.length ? to : process.env.GMAIL_USER,
    bcc: bcc.length ? bcc : undefined,
    subject,
    text,
    html,
  });
  return recipients;
}
