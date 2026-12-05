import { PAYMENT_BADGE, STATUS_BADGE } from '../constants.js';

export function StatusBadge({ status }) {
  return <span className={`badge bg-${STATUS_BADGE[status] || 'secondary'}`}>{status || '-'}</span>;
}

export function PaymentBadge({ status }) {
  return <span className={`badge bg-${PAYMENT_BADGE[status] || 'secondary'}`}>{status || 'Unpaid'}</span>;
}
