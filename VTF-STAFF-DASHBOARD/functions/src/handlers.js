'use strict';
const crypto = require('crypto');
const admin = require('firebase-admin');
const { HttpsError } = require('firebase-functions/v2/https');
if (!admin.apps.length) admin.initializeApp();
const db = admin.firestore();
const { FieldValue, Timestamp } = require('firebase-admin/firestore');
const calc = require('./vatCalc');
const P = require('./periods');
const { validateCustomer, normCustomer } = require('./validate');
const { STATUS_LABELS, EDITABLE, canTransition } = require('./workflow');

const bad = (m) => new HttpsError('invalid-argument', m);
const requireFilingId = (value) => {
  const id = typeof value === 'string' ? value.trim() : '';
  if (!id || id.includes('/')) throw bad('A valid filing ID is required.');
  return id;
};
const DONE = ['completed', 'amended'];
const todayLK = () => new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);
const str = (v, max = 300) => String(v ?? '').trim().slice(0, max);
const pick = (v, list, def) => (list.includes(v) ? v : def);
const numOr0 = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const numOrNull = (v) => (v === '' || v == null || !Number.isFinite(Number(v)) ? null : Number(v));

const ser = (v) => {
  if (v == null) return v;
  if (v instanceof Timestamp) return v.toDate().toISOString();
  if (Array.isArray(v)) return v.map(ser);
  if (typeof v === 'object') { const o = {}; for (const k of Object.keys(v)) o[k] = ser(v[k]); return o; }
  return v;
};
const rows = (snap) => snap.docs.map((d) => ser({ id: d.id, ...d.data() }));

const DEFAULT_SETTINGS = {
  firmName: 'VTF Staff Dashboard', filingDueMonthsAfter: 1, filingDueDay: 0, deadlineWarningDays: 7,
  tinPattern: '^[A-Za-z0-9-]{5,20}$', vatPattern: '^[A-Za-z0-9-]{6,20}$', maxUploadMB: 5,
};
async function getSettings() {
  const s = await db.doc('systemSettings/general').get();
  return { ...DEFAULT_SETTINGS, ...(s.exists ? s.data() : {}) };
}
async function getRates() {
  return (await db.collection('taxRates').get()).docs.map((d) => ({ id: d.id, ...d.data() }));
}

async function actorOf(d) {
  if (!d.actorId) throw bad('Choose the acting staff member in the top bar first (Staff page → add one if the list is empty).');
  const s = await db.doc(`users/${d.actorId}`).get();
  if (!s.exists || s.data().active === false) throw bad('The selected staff member was not found or is inactive.');
  return { id: s.id, name: s.data().name };
}
async function audit(actor, action, extra = {}) {
  await db.collection('auditLogs').add({
    userId: actor?.id || null, staffName: actor?.name || 'System', action,
    customerId: extra.customerId || null, filingId: extra.filingId || null, details: extra.details || null,
    createdAt: FieldValue.serverTimestamp(),
  });
}
async function notify(type, title, message, extra = {}) {
  const col = db.collection('notifications');
  const body = { type, title, message, link: extra.link || null, filingId: extra.filingId || null, customerId: extra.customerId || null, read: false, createdAt: FieldValue.serverTimestamp() };
  if (extra.id) { try { await col.doc(extra.id).create(body); } catch (e) { if (e.code !== 6 && !/ALREADY_EXISTS/.test(String(e.message))) throw e; } } else await col.add(body);
}

// ---------- line normalisation ----------
const normSale = (l) => ({
  lineId: str(l.lineId, 60) || crypto.randomUUID(), entryType: pick(l.entryType, ['invoice', 'creditNote', 'debitNote'], 'invoice'),
  invoiceNo: str(l.invoiceNo, 60), date: str(l.date, 10), party: str(l.party, 160), partyTin: str(l.partyTin, 30), description: str(l.description, 300),
  supplyCategory: pick(l.supplyCategory, ['standard', 'zero', 'exempt'], 'standard'), amount: numOr0(l.amount),
  amountBasis: pick(l.amountBasis, ['exclusive', 'inclusive'], 'exclusive'), vatRate: numOrNull(l.vatRate), invoiceVatAmount: numOrNull(l.invoiceVatAmount),
});
const normPurchase = (l) => ({
  lineId: str(l.lineId, 60) || crypto.randomUUID(), entryType: pick(l.entryType, ['invoice', 'creditNote', 'debitNote'], 'invoice'),
  kind: pick(l.kind, ['local', 'import'], 'local'), invoiceNo: str(l.invoiceNo, 60), date: str(l.date, 10), party: str(l.party, 160), partyTin: str(l.partyTin, 30),
  description: str(l.description, 300), category: str(l.category, 80), amount: numOr0(l.amount),
  amountBasis: pick(l.amountBasis, ['exclusive', 'inclusive'], 'exclusive'), vatRate: numOrNull(l.vatRate), invoiceVatAmount: numOrNull(l.invoiceVatAmount),
  eligibleInputVat: numOr0(l.eligibleInputVat),
});
const normAdj = (a) => ({ description: str(a.description, 200), direction: pick(a.direction, ['increase', 'decrease'], 'increase'), amount: numOr0(a.amount) });

async function runCalc(f, sales, purchases) {
  return calc.calculate({
    periodStart: f.periodStart, periodEnd: f.periodEnd, rates: await getRates(), sales, purchases,
    adjustments: f.adjustments || [], apportionmentPercent: f.apportionmentPercent ?? 100, nilReturn: !!f.nilReturn,
  });
}
async function loadLines(filingId) {
  const [s, p] = await Promise.all([
    db.collection('salesInvoices').where('filingId', '==', filingId).get(),
    db.collection('purchaseInvoices').where('filingId', '==', filingId).get(),
  ]);
  const byIdx = (a, b) => (a.idx ?? 0) - (b.idx ?? 0);
  return { sales: rows(s).sort(byIdx), purchases: rows(p).sort(byIdx) };
}

// ---------- shared pending-period logic ----------
async function pendingFor(year, month0) {
  const settings = await getSettings();
  const custSnap = await db.collection('customers').where('vatStatus', '==', 'registered').limit(2000).get();
  const items = [];
  for (const c of custSnap.docs) {
    const cu = c.data();
    const pe = P.periodEndingIn(cu, year, month0);
    if (!pe) continue;
    const b = P.periodBounds(pe.periodType, pe.year, pe.period, pe.cycle);
    items.push({ customerId: c.id, customer: cu, pe, b, due: P.dueDate(b.end, settings), ref: db.doc(`vatFilings/${c.id}_${b.key}`) });
  }
  const snaps = items.length ? await db.getAll(...items.map((i) => i.ref)) : [];
  const today = todayLK();
  return items.map((i, k) => {
    const f = snaps[k].exists ? snaps[k].data() : null;
    return {
      customerId: i.customerId, name: i.customer.name, tin: i.customer.tin, periodType: i.pe.periodType, year: i.pe.year, period: i.pe.period,
      periodKey: i.b.key, periodLabel: i.b.label, dueDate: i.due, daysRemaining: P.daysBetween(today, i.due),
      status: f ? f.status : 'not_started', filingId: f ? snaps[k].id : null, reference: f ? f.reference : null,
      netVat: f ? f.totals?.netVat ?? null : null, staff: f ? f.assignedStaffName || '' : '',
    };
  });
}
const prevMonth = () => { const t = todayLK(); const y = Number(t.slice(0, 4)), m0 = Number(t.slice(5, 7)) - 1; return m0 === 0 ? [y - 1, 11] : [y, m0 - 1]; };

const handlers = {
  // ===== dashboard =====
  async dashboard(d) {
    const [dy, dm] = prevMonth();
    const year = Number(d.year) || dy, month0 = d.month != null ? Number(d.month) - 1 : dm;
    const [items, totalC, regC, yearSnap, recentSnap] = await Promise.all([
      pendingFor(year, month0),
      db.collection('customers').count().get(),
      db.collection('customers').where('vatStatus', '==', 'registered').count().get(),
      db.collection('vatFilings').where('year', '==', year).get(),
      db.collection('vatFilings').orderBy('updatedAt', 'desc').limit(8).get(),
    ]);
    const s = { total: items.length, completed: 0, draft: 0, review: 0, pending: 0, overdue: 0, notStarted: 0 };
    items.forEach((i) => {
      if (DONE.includes(i.status)) s.completed++;
      else {
        s.pending++;
        if (['draft', 'in_progress'].includes(i.status)) s.draft++;
        else if (i.status === 'not_started') s.notStarted++;
        else s.review++;
        if (i.daysRemaining < 0) s.overdue++;
      }
    });
    const monthly = Array.from({ length: 12 }, (_, i) => ({ month: P.MON[i], total: 0, completed: 0 }));
    yearSnap.docs.forEach((x) => { const f = x.data(); const m = Number(f.periodEnd.slice(5, 7)) - 1; monthly[m].total++; if (DONE.includes(f.status)) monthly[m].completed++; });
    const upcoming = items.filter((i) => !DONE.includes(i.status)).sort((a, b) => a.daysRemaining - b.daysRemaining);
    return {
      year, month: month0 + 1, stats: { totalCustomers: totalC.data().count, registeredCustomers: regC.data().count, ...s },
      monthly, recent: rows(recentSnap).map(slimFiling), pending: upcoming.slice(0, 50),
    };
  },
  async periodPending(d) { // Pending Filings page
    const [dy, dm] = prevMonth();
    const items = await pendingFor(Number(d.year) || dy, d.month != null ? Number(d.month) - 1 : dm);
    return { items: items.filter((i) => !DONE.includes(i.status)).sort((a, b) => a.daysRemaining - b.daysRemaining) };
  },

  // ===== customers =====
  async listCustomers(d) {
    const page = Math.max(1, Number(d.page) || 1), size = Math.min(50, Number(d.pageSize) || 15);
    const dir = d.sort === 'name_desc' ? 'desc' : 'asc';
    const search = str(d.search, 60);
    let list, total;
    if (search) {
      const lo = search.toLowerCase(), up = search.toUpperCase(), dg = search.replace(/\D/g, '');
      const pref = (f, v) => db.collection('customers').where(f, '>=', v).where(f, '<=', v + '\uf8ff').limit(100).get();
      const qs = [pref('nameLower', lo), pref('tin', up), pref('vatNumber', up)];
      if (dg.length >= 3) qs.push(pref('phoneKey', dg));
      const seen = new Map();
      (await Promise.all(qs)).forEach((sn) => sn.docs.forEach((x) => seen.set(x.id, ser({ id: x.id, ...x.data() }))));
      list = [...seen.values()].filter((c) => (!d.businessType || c.businessType === d.businessType) && (!d.vatStatus || c.vatStatus === d.vatStatus));
      list.sort((a, b) => (dir === 'asc' ? 1 : -1) * a.nameLower.localeCompare(b.nameLower));
      total = list.length; list = list.slice((page - 1) * size, page * size);
    } else {
      let q = db.collection('customers');
      if (d.businessType) q = q.where('businessType', '==', d.businessType);
      if (d.vatStatus) q = q.where('vatStatus', '==', d.vatStatus);
      total = (await q.count().get()).data().count;
      list = rows(await q.orderBy('nameLower', dir).offset((page - 1) * size).limit(size).get());
    }
    const lasts = await Promise.all(list.map((c) => db.collection('vatFilings').where('customerId', '==', c.id).orderBy('periodStart', 'desc').limit(1).get()));
    list.forEach((c, i) => { const f = lasts[i].docs[0]?.data(); c.lastPeriod = f?.periodLabel || null; c.lastStatus = f?.status || 'not_started'; });
    return { customers: list, total, page, pageSize: size };
  },
  async getCustomer(d) {
    const s = await db.doc(`customers/${d.id}`).get();
    if (!s.exists) throw new HttpsError('not-found', 'Customer not found.');
    return { customer: ser({ id: s.id, ...s.data() }) };
  },
  async saveCustomer(d) {
    const actor = await actorOf(d);
    const c = d.customer || {};
    const errs = validateCustomer(c, await getSettings());
    if (errs.length) throw bad(errs.join(' '));
    const body = normCustomer(c);
    const col = db.collection('customers');
    const id = await db.runTransaction(async (tx) => {
      const dup = await tx.get(col.where('tin', '==', body.tin));
      const clash = dup.docs.find((x) => x.id !== d.id);
      if (clash) throw new HttpsError('already-exists', `A customer with TIN ${body.tin} already exists (${clash.data().name}).`);
      if (d.id) {
        const ref = col.doc(d.id);
        if (!(await tx.get(ref)).exists) throw new HttpsError('not-found', 'Customer not found.');
        tx.update(ref, { ...body, updatedAt: FieldValue.serverTimestamp(), updatedBy: actor.id, updatedByName: actor.name });
        return d.id;
      }
      const ref = col.doc();
      tx.set(ref, { ...body, createdAt: FieldValue.serverTimestamp(), createdBy: actor.id, createdByName: actor.name, updatedAt: FieldValue.serverTimestamp(), updatedBy: actor.id, updatedByName: actor.name });
      return ref.id;
    });
    await audit(actor, d.id ? 'Customer updated' : 'Customer created', { customerId: id, details: { name: body.name, tin: body.tin } });
    return { id };
  },

  // ===== periods / filings =====
  async periodInfo(d) {
    const type = pick(d.periodType, ['monthly', 'quarterly'], 'monthly');
    const cycle = Number(d.quarterCycle) || 1;
    const b = P.periodBounds(type, d.year, d.period, cycle);
    if (!b) throw bad('Invalid tax period.');
    const [settings, rates] = await Promise.all([getSettings(), getRates()]);
    const pr = calc.pickRate(rates, 'standard', b.start, b.end);
    let existing = null;
    if (d.customerId) {
      const s = await db.doc(`vatFilings/${d.customerId}_${b.key}`).get();
      if (s.exists) existing = { id: s.id, reference: s.data().reference, status: s.data().status };
    }
    return { ...b, dueDate: P.dueDate(b.end, settings), rate: pr.rate, rateWarning: pr.warning, existing };
  },
  async createFiling(d) {
    const actor = await actorOf(d);
    const cs = await db.doc(`customers/${d.customerId}`).get();
    if (!cs.exists) throw bad('Select a customer first.');
    const c = cs.data();
    const type = pick(d.periodType, ['monthly', 'quarterly'], 'monthly');
    const b = P.periodBounds(type, d.year, d.period, c.quarterCycle || 1);
    if (!b) throw bad('Invalid tax period.');
    const [settings, rates] = await Promise.all([getSettings(), getRates()]);
    const pr = calc.pickRate(rates, 'standard', b.start, b.end);
    const id = `${cs.id}_${b.key}`;   // deterministic id => duplicate (customer, period) filings are impossible
    const ref = db.doc(`vatFilings/${id}`), seqRef = db.doc('systemSettings/counters');
    const staffId = str(d.assignedStaffId, 60) || c.assignedStaffId || actor.id;
    const staffSnap = await db.doc(`users/${staffId}`).get();
    const out = await db.runTransaction(async (tx) => {
      const [ex, seqS] = await Promise.all([tx.get(ref), tx.get(seqRef)]);
      if (ex.exists) throw new HttpsError('already-exists', `A filing for ${c.name} for ${b.label} already exists (${ex.data().reference}). Open it, or create an amendment if it is completed.`);
      const seq = (seqS.exists ? seqS.data().filingSeq : 0) + 1;
      const reference = `VTF-${b.start.slice(0, 4)}-${String(seq).padStart(5, '0')}`;
      const empty = calc.calculate({ periodStart: b.start, periodEnd: b.end, rates, nilReturn: true });
      tx.set(seqRef, { filingSeq: seq }, { merge: true });
      tx.set(ref, {
        reference, customerId: cs.id, customerName: c.name, tin: c.tin, vatNumber: c.vatNumber || '', customerPhone: c.phone || '',
        periodType: type, year: Number(d.year), period: Number(d.period), periodKey: b.key, periodLabel: b.label, quarterCycle: c.quarterCycle || 1,
        periodStart: b.start, periodEnd: b.end, vatRate: pr.rate, dueDate: P.dueDate(b.end, settings), preparationDate: todayLK(),
        assignedStaffId: staffId, assignedStaffName: staffSnap.exists ? staffSnap.data().name : actor.name,
        status: 'draft', revision: 0, isAmendment: false, amendmentOf: null, nilReturn: false, apportionmentPercent: 100, adjustments: [], notes: '',
        totals: empty.totals, issues: empty.issues, needsAdminReview: false, irdSubmitted: false, irdSubmissionDate: null, irdReference: null,
        createdAt: FieldValue.serverTimestamp(), createdBy: actor.id, createdByName: actor.name, updatedAt: FieldValue.serverTimestamp(), updatedBy: actor.id, updatedByName: actor.name,
      });
      return { reference };
    });
    await db.collection('filingStatusHistory').add({ filingId: id, customerId: cs.id, from: null, to: 'draft', note: 'Filing created', by: actor.id, byName: actor.name, at: FieldValue.serverTimestamp() });
    await audit(actor, 'Filing created', { customerId: cs.id, filingId: id, details: { reference: out.reference, period: b.label } });
    return { id, reference: out.reference };
  },
  async calculate(d) {
    const sales = (d.sales || []).map(normSale), purchases = (d.purchases || []).map(normPurchase);
    const f = { periodStart: d.periodStart, periodEnd: d.periodEnd, adjustments: (d.adjustments || []).map(normAdj), apportionmentPercent: d.apportionmentPercent, nilReturn: d.nilReturn };
    return await runCalc(f, sales, purchases);
  },
  async getFiling(d) {
    const id = requireFilingId(d.id);
    const s = await db.doc(`vatFilings/${id}`).get();
    if (!s.exists) throw new HttpsError('not-found', 'Filing not found.');
    const filing = ser({ id: s.id, ...s.data() });
    const [lines, docs, hist, revs] = await Promise.all([
      loadLines(s.id),
      db.collection('filingDocuments').where('filingId', '==', s.id).get(),
      db.collection('filingStatusHistory').where('filingId', '==', s.id).get(),
      db.collection('vatFilings').where('customerId', '==', filing.customerId).where('periodKey', '==', filing.periodKey).get().catch(() => null),
    ]);
    const calcRes = await runCalc(filing, lines.sales, lines.purchases);
    return {
      filing, sales: lines.sales, purchases: lines.purchases, calc: calcRes,
      documents: rows(docs).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)),
      history: rows(hist).sort((a, b) => (a.at < b.at ? 1 : -1)),
      revisions: revs ? rows(revs).map((r) => ({ id: r.id, reference: r.reference, revision: r.revision, status: r.status })).sort((a, b) => a.revision - b.revision) : [],
    };
  },
  async saveFiling(d) {
    const actor = await actorOf(d);
    const ref = db.doc(`vatFilings/${d.filingId}`);
    const cur = await ref.get();
    if (!cur.exists) throw new HttpsError('not-found', 'Filing not found.');
    const f0 = cur.data();
    if (!EDITABLE.includes(f0.status)) throw new HttpsError('failed-precondition', `A filing that is “${STATUS_LABELS[f0.status]}” cannot be edited. Use an amendment for completed filings.`);
    const m = d.filing || {};
    const sales = (d.sales || []).slice(0, 400).map(normSale), purchases = (d.purchases || []).slice(0, 400).map(normPurchase);
    const f = { ...f0, adjustments: (m.adjustments || []).slice(0, 50).map(normAdj), apportionmentPercent: m.apportionmentPercent ?? 100, nilReturn: !!m.nilReturn };
    const res = await runCalc(f, sales, purchases);
    let staffName = f0.assignedStaffName, staffId = f0.assignedStaffId;
    if (m.assignedStaffId && m.assignedStaffId !== f0.assignedStaffId) {
      const s = await db.doc(`users/${m.assignedStaffId}`).get();
      if (s.exists) { staffId = s.id; staffName = s.data().name; }
    }
    let status = f0.status;
    if (['draft', 'in_progress'].includes(status)) status = d.asDraft ? 'draft' : 'in_progress';
    // replace line items atomically
    const [oldS, oldP] = await Promise.all([db.collection('salesInvoices').where('filingId', '==', d.filingId).get(), db.collection('purchaseInvoices').where('filingId', '==', d.filingId).get()]);
    const batch = db.batch();
    oldS.docs.forEach((x) => batch.delete(x.ref)); oldP.docs.forEach((x) => batch.delete(x.ref));
    const meta = { filingId: d.filingId, customerId: f0.customerId, createdBy: actor.id, createdAt: FieldValue.serverTimestamp() };
    sales.forEach((l, i) => batch.set(db.collection('salesInvoices').doc(), { ...l, ...meta, idx: i, computed: res.lines.sales[i] }));
    purchases.forEach((l, i) => batch.set(db.collection('purchaseInvoices').doc(), { ...l, ...meta, idx: i, computed: res.lines.purchases[i] }));
    batch.update(ref, {
      adjustments: f.adjustments, apportionmentPercent: f.apportionmentPercent, nilReturn: f.nilReturn, notes: str(m.notes, 2000),
      preparationDate: str(m.preparationDate, 10) || f0.preparationDate, assignedStaffId: staffId, assignedStaffName: staffName, status,
      totals: res.totals, issues: res.issues, needsAdminReview: res.needsAdminReview, updatedAt: FieldValue.serverTimestamp(), updatedBy: actor.id, updatedByName: actor.name,
    });
    await batch.commit();
    if (status !== f0.status) await db.collection('filingStatusHistory').add({ filingId: d.filingId, customerId: f0.customerId, from: f0.status, to: status, note: 'Saved', by: actor.id, byName: actor.name, at: FieldValue.serverTimestamp() });
    await audit(actor, 'Filing edited', { customerId: f0.customerId, filingId: d.filingId, details: { reference: f0.reference, netVat: res.totals.netVat, sales: sales.length, purchases: purchases.length } });
    return { status, calc: res };
  },
  async setStatus(d) {
    const actor = await actorOf(d);
    const ref = db.doc(`vatFilings/${d.filingId}`);
    const cur = await ref.get();
    if (!cur.exists) throw new HttpsError('not-found', 'Filing not found.');
    const f = cur.data(), to = d.to, note = str(d.note, 500);
    if (!canTransition(f.status, to)) throw new HttpsError('failed-precondition', `Cannot move a filing from “${STATUS_LABELS[f.status]}” to “${STATUS_LABELS[to] || to}”.`);
    if (to === 'correction_required' && !note) throw bad('Please describe what must be corrected.');
    const patch = { status: to, updatedAt: FieldValue.serverTimestamp(), updatedBy: actor.id, updatedByName: actor.name };
    if (['ready_for_review', 'resubmitted'].includes(to)) {
      const lines = await loadLines(d.filingId);
      const res = await runCalc(f, lines.sales, lines.purchases);
      if (res.hasErrors) throw bad(`Fix these before submitting: ${res.issues.filter((i) => i.severity === 'error').map((i) => i.message).join(' | ')}`);
      Object.assign(patch, { totals: res.totals, issues: res.issues, needsAdminReview: res.needsAdminReview, submittedAt: FieldValue.serverTimestamp() });
    }
    if (to === 'completed') {
      const lines = await loadLines(d.filingId);
      const res = await runCalc(f, lines.sales, lines.purchases);
      if (res.hasErrors) throw bad('This filing still has calculation errors and cannot be completed.');
      Object.assign(patch, { totals: res.totals, completedAt: FieldValue.serverTimestamp(), completedBy: actor.id, completedByName: actor.name, reviewNote: note });
    }
    if (to === 'correction_required') Object.assign(patch, { reviewNote: note });
    const batch = db.batch();
    batch.update(ref, patch);
    if (to === 'completed' && f.amendmentOf) batch.update(db.doc(`vatFilings/${f.amendmentOf}`), { status: 'amended', updatedAt: FieldValue.serverTimestamp() });
    await batch.commit();
    await db.collection('filingStatusHistory').add({ filingId: d.filingId, customerId: f.customerId, from: f.status, to, note, by: actor.id, byName: actor.name, at: FieldValue.serverTimestamp() });
    const action = { ready_for_review: 'Filing submitted for review', resubmitted: 'Filing submitted for review', completed: 'Filing approved internally' }[to] || `Filing status → ${STATUS_LABELS[to]}`;
    await audit(actor, action, { customerId: f.customerId, filingId: d.filingId, details: { from: f.status, to, note } });
    const link = `/filings/${d.filingId}`;
    if (['ready_for_review', 'resubmitted'].includes(to)) await notify('review', 'Filing submitted for review', `${f.reference} – ${f.customerName} (${f.periodLabel})`, { link, filingId: d.filingId });
    if (to === 'correction_required') await notify('correction', 'Correction requested', `${f.reference} – ${f.customerName}: ${note}`, { link, filingId: d.filingId });
    if (to === 'completed') await notify('completed', 'Filing completed (internal)', `${f.reference} – ${f.customerName} (${f.periodLabel})`, { link, filingId: d.filingId });
    return { status: to };
  },
  async createAmendment(d) {
    const actor = await actorOf(d);
    const filingId = requireFilingId(d.filingId);
    const origRef = db.doc(`vatFilings/${filingId}`);
    const o = await origRef.get();
    if (!o.exists) throw new HttpsError('not-found', 'Filing not found.');
    const f = o.data();
    if (f.status !== 'completed') throw new HttpsError('failed-precondition', 'Only a completed filing can be amended.');
    const reason = str(d.reason, 500);
    if (!reason) throw bad('Enter the reason for the amendment.');
    const lines = await loadLines(filingId);
    if (lines.sales.length + lines.purchases.length > 499) throw bad('This filing has too many invoice lines to amend in one operation.');
    const amendment = await db.runTransaction(async (tx) => {
      const current = await tx.get(origRef);
      if (!current.exists || current.data().status !== 'completed') throw new HttpsError('failed-precondition', 'Only a completed filing can be amended.');
      const currentFiling = current.data();
      const siblings = await tx.get(db.collection('vatFilings').where('customerId', '==', currentFiling.customerId).where('periodKey', '==', currentFiling.periodKey));
      if (siblings.docs.some((x) => x.data().isAmendment && !DONE.includes(x.data().status))) throw new HttpsError('failed-precondition', 'An amendment for this period is already in progress.');
      const revision = siblings.size;
      const newRef = db.doc(`vatFilings/${filingId}_R${revision}`);
      const existing = await tx.get(newRef);
      if (existing.exists) throw new HttpsError('already-exists', 'This amendment revision already exists.');
      tx.create(newRef, { ...currentFiling, reference: `${currentFiling.reference.split('-R')[0]}-R${revision}`, status: 'draft', revision, isAmendment: true, amendmentOf: filingId, amendmentReason: reason,
        irdSubmitted: false, irdSubmissionDate: null, irdReference: null, completedAt: null, completedBy: null, completedByName: null, reviewNote: '',
        createdAt: FieldValue.serverTimestamp(), createdBy: actor.id, createdByName: actor.name, updatedAt: FieldValue.serverTimestamp(), updatedBy: actor.id, updatedByName: actor.name });
      lines.sales.forEach((l) => { const { id, ...rest } = l; tx.create(db.collection('salesInvoices').doc(), { ...rest, filingId: newRef.id, createdAt: FieldValue.serverTimestamp() }); });
      lines.purchases.forEach((l) => { const { id, ...rest } = l; tx.create(db.collection('purchaseInvoices').doc(), { ...rest, filingId: newRef.id, createdAt: FieldValue.serverTimestamp() }); });
      return { id: newRef.id, revision, customerId: currentFiling.customerId, reference: currentFiling.reference };
    });
    await db.collection('filingStatusHistory').add({ filingId: amendment.id, customerId: amendment.customerId, from: null, to: 'draft', note: `Amendment of ${amendment.reference}: ${reason}`, by: actor.id, byName: actor.name, at: FieldValue.serverTimestamp() });
    await audit(actor, 'Filing amended', { customerId: amendment.customerId, filingId: amendment.id, details: { original: filingId, reason, revision: amendment.revision } });
    return { id: amendment.id };
  },
  async recordIrdSubmission(d) { // records ONLY that staff submitted it on the IRD portal; the app never files with IRD
    const actor = await actorOf(d);
    const ref = db.doc(`vatFilings/${d.filingId}`);
    const s = await ref.get();
    if (!s.exists || s.data().status !== 'completed') throw new HttpsError('failed-precondition', 'Only completed filings can be marked as submitted to IRD.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d.date || '')) throw bad('Enter the IRD submission date.');
    await ref.update({ irdSubmitted: true, irdSubmissionDate: d.date, irdReference: str(d.irdReference, 80), irdRecordedBy: actor.name, updatedAt: FieldValue.serverTimestamp() });
    await audit(actor, 'IRD submission recorded', { customerId: s.data().customerId, filingId: d.filingId, details: { date: d.date, irdReference: str(d.irdReference, 80) } });
    return { ok: true };
  },
  async listFilings(d) {
    let q = db.collection('vatFilings');
    if (d.customerId) q = q.where('customerId', '==', d.customerId).orderBy('periodStart', 'desc');
    else if (d.from || d.to) { if (d.from) q = q.where('periodStart', '>=', d.from); if (d.to) q = q.where('periodStart', '<=', d.to); q = q.orderBy('periodStart', 'desc'); }
    else if (d.status) q = q.where('status', '==', d.status).orderBy('updatedAt', 'desc');
    else if (d.year) q = q.where('year', '==', Number(d.year)).orderBy('updatedAt', 'desc');
    else q = q.orderBy('updatedAt', 'desc');
    let list = rows(await q.limit(1000).get()).map(slimFiling);
    if (d.status) list = list.filter((f) => f.status === d.status);
    if (d.year) list = list.filter((f) => f.year === Number(d.year));
    if (d.month) list = list.filter((f) => Number(f.periodEnd.slice(5, 7)) === Number(d.month));
    if (d.periodType) list = list.filter((f) => f.periodType === d.periodType);
    if (d.staffId) list = list.filter((f) => f.assignedStaffId === d.staffId);
    if (d.businessType) { const ids = new Set(rows(await db.collection('customers').where('businessType', '==', d.businessType).get()).map((c) => c.id)); list = list.filter((f) => ids.has(f.customerId)); }
    if (d.group === 'pending') list = list.filter((f) => !DONE.includes(f.status));
    if (d.group === 'completed') list = list.filter((f) => DONE.includes(f.status));
    if (d.search) { const s = String(d.search).toLowerCase(); list = list.filter((f) => [f.reference, f.customerName, f.tin, f.vatNumber, f.customerPhone].join(' ').toLowerCase().includes(s)); }
    return { filings: list };
  },

  // ===== documents =====
  async uploadDocument(d) {
    const actor = await actorOf(d);
    const filingId = requireFilingId(d.filingId);
    const fs = await db.doc(`vatFilings/${filingId}`).get();
    if (!fs.exists) throw new HttpsError('not-found', 'Filing not found.');
    if (!EDITABLE.includes(fs.data().status)) throw new HttpsError('failed-precondition', 'Documents can only be attached to editable filings.');
    const settings = await getSettings();
    const buf = Buffer.from(String(d.dataBase64 || ''), 'base64');
    if (!buf.length) throw bad('Empty file.');
    if (buf.length > settings.maxUploadMB * 1024 * 1024) throw bad(`File is larger than ${settings.maxUploadMB} MB.`);
    const hex = buf.subarray(0, 4).toString('hex');
    const type = hex.startsWith('25504446') ? 'application/pdf' : hex.startsWith('ffd8ff') ? 'image/jpeg' : hex === '89504e47' ? 'image/png' : null;
    if (!type) throw bad('Only PDF, JPG, JPEG and PNG files are accepted.');
    const category = pick(d.category, ['sales_invoice', 'purchase_invoice', 'import_document', 'export_document', 'credit_note', 'debit_note', 'other'], 'other');
    const id = crypto.randomUUID();
    const fileName = str(d.fileName, 120).replace(/[^\w.\- ]+/g, '_') || 'document';
    const storagePath = `filings/${filingId}/${id}-${fileName}`;
    await admin.storage().bucket(process.env.STORAGE_BUCKET || undefined).file(storagePath).save(buf, { contentType: type, resumable: false });
    await db.doc(`filingDocuments/${id}`).set({ filingId, customerId: fs.data().customerId, category, lineId: str(d.lineId, 60) || null, fileName, contentType: type, size: buf.length, storagePath, uploadedBy: actor.id, uploadedByName: actor.name, createdAt: FieldValue.serverTimestamp() });
    await audit(actor, 'Document uploaded', { customerId: fs.data().customerId, filingId, details: { fileName, category } });
    return { id };
  },
  async getDocument(d) {
    const s = await db.doc(`filingDocuments/${d.id}`).get();
    if (!s.exists) throw new HttpsError('not-found', 'Document not found.');
    const [buf] = await admin.storage().bucket(process.env.STORAGE_BUCKET || undefined).file(s.data().storagePath).download();
    return { fileName: s.data().fileName, contentType: s.data().contentType, dataBase64: buf.toString('base64') };
  },
  async deleteDocument(d) {
    const actor = await actorOf(d);
    const s = await db.doc(`filingDocuments/${d.id}`).get();
    if (!s.exists) throw new HttpsError('not-found', 'Document not found.');
    const f = await db.doc(`vatFilings/${s.data().filingId}`).get();
    if (f.exists && !EDITABLE.includes(f.data().status)) throw new HttpsError('failed-precondition', 'Documents of a filing under review or completed cannot be deleted.');
    await admin.storage().bucket(process.env.STORAGE_BUCKET || undefined).file(s.data().storagePath).delete({ ignoreNotFound: true });
    await s.ref.delete();
    await audit(actor, 'Document deleted', { customerId: s.data().customerId, filingId: s.data().filingId, details: { fileName: s.data().fileName } });
    return { ok: true };
  },
  async listDocuments(d) {
    const snap = await db.collection('filingDocuments').orderBy('createdAt', 'desc').limit(500).get();
    let list = rows(snap);
    if (d.category) list = list.filter((x) => x.category === d.category);
    if (d.customerId) list = list.filter((x) => x.customerId === d.customerId);
    if (d.search) { const q = String(d.search).toLowerCase(); list = list.filter((x) => x.fileName.toLowerCase().includes(q)); }
    const ids = [...new Set(list.map((x) => x.filingId))];
    const fs = ids.length ? await db.getAll(...ids.map((i) => db.doc(`vatFilings/${i}`))) : [];
    const info = Object.fromEntries(fs.filter((s) => s.exists).map((s) => [s.id, { reference: s.data().reference, customerName: s.data().customerName, periodLabel: s.data().periodLabel }]));
    return { documents: list.map((x) => ({ ...x, ...(info[x.filingId] || {}) })) };
  },

  // ===== staff =====
  async listStaff() { return { staff: rows(await db.collection('users').orderBy('name').get()) }; },
  async saveStaff(d) {
    const actor = d.bootstrap ? null : await actorOf(d).catch(async (e) => { if ((await db.collection('users').limit(1).get()).empty) return null; throw e; });
    const s = d.staff || {};
    if (str(s.name).length < 2) throw bad('Staff name is required.');
    if (s.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s.email)) throw bad('Email format is invalid.');
    const body = { name: str(s.name, 100), email: str(s.email, 120).toLowerCase(), phone: str(s.phone, 20), active: s.active !== false, updatedAt: FieldValue.serverTimestamp() };
    let id = d.id;
    if (id) await db.doc(`users/${id}`).update(body);
    else { const r = await db.collection('users').add({ ...body, dateJoined: str(s.dateJoined, 10) || todayLK(), createdAt: FieldValue.serverTimestamp() }); id = r.id; }
    await audit(actor || { id, name: body.name }, d.id ? 'Staff account changed' : 'Staff account created', { details: { name: body.name, active: body.active } });
    return { id };
  },
  async staffActivity(d) {
    const snap = await db.collection('vatFilings').where('assignedStaffId', '==', d.id).get();
    const list = rows(snap).map(slimFiling);
    return { filings: list, completed: list.filter((f) => DONE.includes(f.status)).length, pending: list.filter((f) => !DONE.includes(f.status)).length };
  },

  // ===== notifications / audit =====
  async listNotifications() { return { notifications: rows(await db.collection('notifications').orderBy('createdAt', 'desc').limit(100).get()) }; },
  async unreadCount() { return { count: (await db.collection('notifications').where('read', '==', false).count().get()).data().count }; },
  async markRead(d) {
    const actor = await actorOf(d);
    if (d.all) { const sn = await db.collection('notifications').where('read', '==', false).get(); const b = db.batch(); sn.docs.forEach((x) => b.update(x.ref, { read: true })); await b.commit(); }
    else await db.doc(`notifications/${d.id}`).update({ read: d.read !== false });
    await audit(actor, d.all ? 'All notifications marked read' : (d.read === false ? 'Notification marked unread' : 'Notification marked read'), { details: d.all ? null : { notificationId: d.id } });
    return { ok: true };
  },
  async announce(d) {
    const actor = await actorOf(d);
    if (!str(d.title)) throw bad('Enter a title.');
    await notify('announcement', str(d.title, 120), str(d.message, 500), {});
    await audit(actor, 'Announcement posted', { details: { title: str(d.title, 120) } });
    return { ok: true };
  },
  async scanDeadlines() { return { created: await scanDeadlines() }; },
  async listAudit(d) {
    let list = rows(await db.collection('auditLogs').orderBy('createdAt', 'desc').limit(500).get());
    if (d.search) { const q = String(d.search).toLowerCase(); list = list.filter((x) => JSON.stringify(x).toLowerCase().includes(q)); }
    return { logs: list };
  },

  // ===== settings / tax rules =====
  async getSettings() {
    return { settings: await getSettings(), rates: (await getRates()).sort((a, b) => (a.effectiveFrom < b.effectiveFrom ? 1 : -1)) };
  },
  async saveSettings(d) {
    const actor = await actorOf(d);
    const s = d.settings || {};
    const settingNumber = (value, fallback, min, max, integer = true) => {
      const n = Number(value ?? fallback);
      if (!Number.isFinite(n) || (integer && !Number.isInteger(n))) throw bad('Enter valid numeric settings.');
      return Math.max(min, Math.min(max, n));
    };
    const body = {
      firmName: str(s.firmName, 100) || DEFAULT_SETTINGS.firmName, filingDueMonthsAfter: settingNumber(s.filingDueMonthsAfter, 1, 0, 6),
      filingDueDay: settingNumber(s.filingDueDay, 0, 0, 28), deadlineWarningDays: settingNumber(s.deadlineWarningDays, 7, 1, 60),
      tinPattern: str(s.tinPattern, 100) || DEFAULT_SETTINGS.tinPattern, vatPattern: str(s.vatPattern, 100) || DEFAULT_SETTINGS.vatPattern,
      maxUploadMB: settingNumber(s.maxUploadMB, 5, 1, 7, false),
    };
    try { new RegExp(body.tinPattern); new RegExp(body.vatPattern); } catch { throw bad('A validation pattern is not a valid regular expression.'); }
    await db.doc('systemSettings/general').set(body, { merge: true });
    await audit(actor, 'Settings changed', { details: body });
    return { ok: true };
  },
  async saveTaxRate(d) {
    const actor = await actorOf(d);
    const r = d.rate || {};
    const rate = Number(r.rate);
    if (!(rate >= 0 && rate <= 100)) throw bad('Rate must be between 0 and 100.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(r.effectiveFrom || '')) throw bad('Effective-from date is required.');
    if (r.effectiveUntil && r.effectiveUntil < r.effectiveFrom) throw bad('Effective-until cannot be before effective-from.');
    const body = { category: pick(r.category, ['standard', 'zero', 'exempt'], 'standard'), rate, effectiveFrom: r.effectiveFrom, effectiveUntil: r.effectiveUntil || null, note: str(r.note, 300), updatedAt: FieldValue.serverTimestamp() };
    const all = await getRates();
    const clash = all.find((x) => x.id !== d.id && x.category === body.category && x.effectiveFrom <= (body.effectiveUntil || '9999-12-31') && (x.effectiveUntil || '9999-12-31') >= body.effectiveFrom);
    if (clash) throw bad(`This overlaps an existing ${clash.category} rate (${clash.rate}% from ${clash.effectiveFrom}). Set an effective-until date on the older rate first.`);
    if (d.id) await db.doc(`taxRates/${d.id}`).update(body); else await db.collection('taxRates').add({ ...body, createdAt: FieldValue.serverTimestamp() });
    await audit(actor, 'Tax rate changed', { details: body });
    return { ok: true };
  },
  async deleteTaxRate(d) {
    const actor = await actorOf(d);
    await db.doc(`taxRates/${d.id}`).delete();
    await audit(actor, 'Tax rate deleted', { details: { id: d.id } });
    return { ok: true };
  },
  // first-run helper: makes sure a default 18% rate exists (effective 1 Jan 2024). Does not overwrite anything.
  async ensureDefaults() {
    const r = await db.collection('taxRates').limit(1).get();
    if (r.empty) await db.collection('taxRates').add({ category: 'standard', rate: 18, effectiveFrom: '2024-01-01', effectiveUntil: null, note: 'Standard VAT rate from 1 Jan 2024 — verify at ird.gov.lk', createdAt: FieldValue.serverTimestamp() });
    return { ok: true };
  },
};

function slimFiling(f) {
  return {
    id: f.id, reference: f.reference, customerId: f.customerId, customerName: f.customerName, tin: f.tin, vatNumber: f.vatNumber, customerPhone: f.customerPhone,
    periodType: f.periodType, year: f.year, period: f.period, periodLabel: f.periodLabel, periodStart: f.periodStart, periodEnd: f.periodEnd, dueDate: f.dueDate,
    status: f.status, revision: f.revision, isAmendment: f.isAmendment, assignedStaffId: f.assignedStaffId, assignedStaffName: f.assignedStaffName,
    totals: f.totals, needsAdminReview: f.needsAdminReview, irdSubmitted: f.irdSubmitted, updatedAt: f.updatedAt, updatedByName: f.updatedByName,
  };
}

// Notifies about filings that are due soon / overdue for the periods that ended in the last 2 months.
async function scanDeadlines() {
  const settings = await getSettings();
  const [y, m0] = prevMonth();
  const earlier = m0 === 0 ? [y - 1, 11] : [y, m0 - 1];
  const items = [...(await pendingFor(y, m0)), ...(await pendingFor(...earlier))];
  let n = 0;
  for (const i of items) {
    if (DONE.includes(i.status) || i.daysRemaining > settings.deadlineWarningDays) continue;
    const msg = i.daysRemaining < 0 ? `${Math.abs(i.daysRemaining)} day(s) overdue` : `due in ${i.daysRemaining} day(s)`;
    await notify('deadline', i.daysRemaining < 0 ? 'Filing overdue' : 'Filing deadline approaching', `${i.name} – ${i.periodLabel}: ${msg} (due ${i.dueDate})`, { id: `deadline_${i.customerId}_${i.periodKey}_${i.dueDate}`, customerId: i.customerId, link: i.filingId ? `/filings/${i.filingId}` : `/filings/new?customerId=${i.customerId}` });
    n++;
  }
  return n;
}

module.exports = { handlers, scanDeadlines, db };
