/** Error con código HTTP y mensaje en español apto para mostrar al usuario. */
export class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export const badRequest = (message, details) => new HttpError(400, message, details);
export const forbidden = (message = 'No tienes acceso a este sorteo.') => new HttpError(403, message);
export const notFound = (message = 'El sorteo no existe o fue eliminado.') => new HttpError(404, message);
export const conflict = (message) => new HttpError(409, message);
export const unprocessable = (message, details) => new HttpError(422, message, details);
