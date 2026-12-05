export const toNumber = (v) => {
  const n = Number(String(v ?? '').replace(/,/g, ''));
  return Number.isFinite(n) && n >= 0 ? n : 0;
};
export const isMoney = (v) => v !== '' && v != null && Number.isFinite(Number(String(v).replace(/,/g, ''))) && Number(String(v).replace(/,/g, '')) >= 0;
export const calcTotal = (government, service) => Math.round((toNumber(government) + toNumber(service)) * 100) / 100;
export const formatLKR = (n) => `LKR ${Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
