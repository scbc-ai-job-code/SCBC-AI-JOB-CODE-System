'use strict';
const safeRe = (p, fallback) => { try { return new RegExp(p); } catch { return new RegExp(fallback); } };
const BUSINESS_TYPES = ['Sole Proprietorship', 'Partnership', 'Private Limited Company', 'Public Limited Company', 'Other'];
const VAT_STATUSES = ['registered', 'pending', 'deregistered', 'not_registered'];

// TIN / VAT number formats are deliberately loose and administrator-configurable (Settings), because the exact
// IRD formats must be verified against the IRD site and can change.
function validateCustomer(c, s = {}) {
  const e = [];
  const name = String(c.name || '').trim();
  const tin = String(c.tin || '').trim();
  if (name.length < 2) e.push('Customer / company name is required.');
  if (!tin) e.push('TIN is mandatory.');
  else if (!safeRe(s.tinPattern || '^[A-Za-z0-9-]{5,20}$', '^.+$').test(tin)) e.push('TIN format looks invalid (see Settings → validation pattern).');
  if (c.vatStatus === 'registered') {
    const v = String(c.vatNumber || '').trim();
    if (!v) e.push('VAT registration number is required for VAT-registered customers.');
    else if (!safeRe(s.vatPattern || '^[A-Za-z0-9-]{6,20}$', '^.+$').test(v)) e.push('VAT registration number format looks invalid.');
  }
  if (c.phone && !/^\+?[0-9 ()-]{7,16}$/.test(String(c.phone).trim())) e.push('Phone number format is invalid.');
  if (c.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(c.email).trim())) e.push('Email address format is invalid.');
  if (!BUSINESS_TYPES.includes(c.businessType)) e.push('Select a business type.');
  if (!VAT_STATUSES.includes(c.vatStatus)) e.push('Select a VAT registration status.');
  if (!['monthly', 'quarterly'].includes(c.taxPeriodType)) e.push('Select the customer’s taxable period (monthly / quarterly).');
  if (c.taxPeriodType === 'quarterly' && ![1, 2, 3].includes(Number(c.quarterCycle))) e.push('Select the quarterly cycle.');
  if (c.vatRegDate && !/^\d{4}-\d{2}-\d{2}$/.test(c.vatRegDate)) e.push('VAT registration date is invalid.');
  return e;
}
const digits = (v) => String(v || '').replace(/\D/g, '');
function normCustomer(c) {
  const t = (v, m = 300) => String(v ?? '').trim().slice(0, m);
  return {
    name: t(c.name, 200), nameLower: t(c.name, 200).toLowerCase(), brn: t(c.brn, 40), tin: t(c.tin, 30).toUpperCase(),
    vatNumber: t(c.vatNumber, 30).toUpperCase(), phone: t(c.phone, 20), phoneKey: digits(c.phone), email: t(c.email, 120).toLowerCase(),
    address: t(c.address, 400), businessType: c.businessType, industry: t(c.industry, 120), vatRegDate: t(c.vatRegDate, 10),
    vatStatus: c.vatStatus, notes: t(c.notes, 2000), taxPeriodType: c.taxPeriodType,
    quarterCycle: c.taxPeriodType === 'quarterly' ? Number(c.quarterCycle) : 1, assignedStaffId: t(c.assignedStaffId, 60),
  };
}
module.exports = { validateCustomer, normCustomer, BUSINESS_TYPES, VAT_STATUSES };
