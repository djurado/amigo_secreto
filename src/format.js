export function formatDate(isoDate) {
  if (!isoDate) return '';
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

export const formatDateTime = (iso) =>
  iso ? new Date(iso).toLocaleString('es', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) : '';

export const formatTime = (iso) => new Date(iso).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

const money = new Intl.NumberFormat('es-EC', { style: 'currency', currency: 'USD' });
export const formatMoney = (n) => (n == null ? '' : money.format(n));

export function hoursUntil(iso) {
  const ms = Date.parse(iso) - Date.now();
  if (ms <= 0) return 0;
  return Math.ceil(ms / 3_600_000);
}

export const newId = () => crypto.randomUUID();
