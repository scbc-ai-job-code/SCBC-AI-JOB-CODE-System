// DEV-ONLY LOCAL PREVIEW STORE & DEMO AUTH ADAPTER.
// Imported ONLY when import.meta.env.DEV is true; tree-shaken out of production builds.
import { STATUS } from '../modules/crg/constants.js';
import { toPayload } from '../modules/crg/utils/formModel.js';
import { clean } from '../modules/crg/utils/objectPath.js';
import { validateFile, validateForSubmit } from '../modules/crg/utils/validation.js';
import {
  canAdminReview, canCreate, canDeleteDraft, canEditForm, canUpdatePayment,
  statusAfterReview, trackingStepFor, validatePayment, validateReview, validateTracking,
} from '../modules/crg/utils/workflow.js';

const APPS_KEY = 'scbc_crg_dev_apps_v2';
const ROLE_KEY = 'scbc_crg_dev_role_v1';

export const DEMO_USERS = {
  staff: { uid: 'crg-local-staff', displayName: 'Staff', email: 'staff@scbc.local', role: 'staff' },
};

const isoOffset = (daysAgo) => new Date(Date.now() - daysAgo * 86400000).toISOString();
const sampleDoc = (appId, docType, name) => ([{
  name,
  path: `demo/${appId}/${docType}/${name}`,
  url: `data:text/plain;charset=utf-8,${encodeURIComponent(`Demo preview placeholder for ${name} (${docType})`)}`,
  size: 24576,
  contentType: 'application/pdf',
  uploadedAt: isoOffset(1),
  uploadedBy: 'demo-staff-1',
}]);

const allDocs = (appId) => ({
  nicPassport: sampleDoc(appId, 'nicPassport', 'NIC_Copies.pdf'),
  form5: sampleDoc(appId, 'form5', 'Signed_Form_5.pdf'),
  form18: sampleDoc(appId, 'form18', 'Signed_Form_18.pdf'),
  form19: sampleDoc(appId, 'form19', 'Signed_Form_19.pdf'),
  aoa: sampleDoc(appId, 'aoa', 'Articles_of_Association.pdf'),
  nameApproval: sampleDoc(appId, 'nameApproval', 'Name_Approval_Letter.pdf'),
});

function seedData() {
  return { apps: [], histories: {} };
}

function readState() {
  try {
    const raw = localStorage.getItem(APPS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed?.apps)) return parsed;
    }
  } catch { /* ignore */ }
  const seeded = seedData();
  try { localStorage.setItem(APPS_KEY, JSON.stringify(seeded)); } catch { /* ignore */ }
  return seeded;
}

function writeState(state) {
  try { localStorage.setItem(APPS_KEY, JSON.stringify(state)); } catch { /* ignore quota */ }
}

const readFileAsDataUrl = (file) => new Promise((resolve) => {
  const reader = new FileReader();
  reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : URL.createObjectURL(file));
  reader.onerror = () => resolve(URL.createObjectURL(file));
  reader.readAsDataURL(file);
});

export function initDevDemoMode() {
  if (!import.meta.env.DEV) return;

  const authListeners = new Set();
  const dataListeners = new Set();
  let currentKey = (() => {
    try {
      const saved = localStorage.getItem(ROLE_KEY);
      return saved && DEMO_USERS[saved] ? saved : 'staff';
    } catch { return 'staff'; }
  })();

  const getUser = () => (currentKey ? DEMO_USERS[currentKey] : null);
  const emitAuth = () => authListeners.forEach((fn) => fn(getUser()));
  const emitData = () => dataListeners.forEach((fn) => fn());

  globalThis.__CRG_DEV_AUTH__ = {
    getUser,
    getUserKey: () => currentKey,
    isActive: () => Boolean(currentKey),
    setUserKey: (key) => {
      currentKey = key && DEMO_USERS[key] ? key : null;
      try {
        if (currentKey) localStorage.setItem(ROLE_KEY, currentKey);
        else localStorage.removeItem(ROLE_KEY);
      } catch { /* ignore */ }
      emitAuth();
    },
    subscribe: (fn) => {
      authListeners.add(fn);
      return () => authListeners.delete(fn);
    },
  };

  const err = (msg, errors = {}) => Object.assign(new Error(msg), { name: 'CRGError', errors });

  globalThis.__CRG_DEV_STORE__ = {
    newApplicationId: () => `crg-demo-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,

    async getApplication(id) {
      const { apps } = readState();
      return apps.find((a) => a.id === id) || null;
    },

    subscribeApplications(user, onData) {
      const push = () => {
        const { apps } = readState();
        const visible = user.role === 'admin' ? apps : apps.filter((a) => a.createdBy === user.uid);
        onData([...visible].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))));
      };
      push();
      dataListeners.add(push);
      return () => dataListeners.delete(push);
    },

    subscribeApplication(id, onData) {
      const push = () => {
        const { apps } = readState();
        onData(apps.find((a) => a.id === id) || null);
      };
      push();
      dataListeners.add(push);
      return () => dataListeners.delete(push);
    },

    subscribeHistory(id, onData) {
      const push = () => {
        const { histories } = readState();
        onData([...(histories[id] || [])]);
      };
      push();
      dataListeners.add(push);
      return () => dataListeners.delete(push);
    },

    async createApplication(id, user, form) {
      if (!canCreate(user)) throw err('Only staff can create CRG applications.');
      const state = readState();
      const year = new Date().getFullYear();
      const maxSeq = state.apps.reduce((max, a) => {
        const parts = String(a.refNo || '').split('-');
        const seq = Number(parts[parts.length - 1]);
        return Number.isFinite(seq) ? Math.max(max, seq) : max;
      }, 0);
      const refNo = `CRG-${year}-${String(maxSeq + 1).padStart(5, '0')}`;
      const now = new Date().toISOString();
      const nextApp = {
        id,
        ...clean(toPayload(form)),
        refNo,
        status: STATUS.DRAFT,
        createdBy: user.uid,
        createdByName: user.name || '',
        createdAt: now,
        updatedAt: now,
        updatedBy: user.uid,
      };
      state.apps.unshift(nextApp);
      state.histories[id] = [{
        id: `h-${Date.now()}`, from: null, to: STATUS.DRAFT, note: 'Draft created',
        by: user.uid, byName: user.name || '', byRole: user.role, at: now,
      }];
      writeState(state);
      emitData();
      return refNo;
    },

    async saveDraft(app, user, form) {
      if (!canEditForm(app, user)) throw err('You can edit only your own applications while they are Draft or Correction Required.');
      const state = readState();
      const now = new Date().toISOString();
      state.apps = state.apps.map((a) => (a.id === app.id ? { ...a, ...clean(toPayload(form)), updatedAt: now, updatedBy: user.uid } : a));
      writeState(state);
      emitData();
    },

    async updateDocuments(app, user, documents) {
      if (!canEditForm(app, user)) throw err('Documents can be changed only while the application is Draft or Correction Required.');
      const state = readState();
      const now = new Date().toISOString();
      state.apps = state.apps.map((a) => (a.id === app.id ? { ...a, documents: clean(documents), updatedAt: now, updatedBy: user.uid } : a));
      writeState(state);
      emitData();
    },

    async submitForVerification(app, user, form) {
      if (!canEditForm(app, user)) throw err('You cannot submit this application.');
      const check = validateForSubmit(form);
      if (!check.ok) throw err('Please complete all required fields and documents.', check.errors);
      const state = readState();
      const now = new Date().toISOString();
      const note = app.status === STATUS.CORRECTION ? 'Resubmitted after correction' : 'Submitted for verification';
      state.apps = state.apps.map((a) => (a.id === app.id
        ? { ...a, ...clean(toPayload(form)), status: STATUS.PENDING, submittedAt: now, updatedAt: now, updatedBy: user.uid }
        : a));
      state.histories[app.id] = [
        ...(state.histories[app.id] || []),
        { id: `h-${Date.now()}`, from: app.status, to: STATUS.PENDING, note, by: user.uid, byName: user.name || '', byRole: user.role, at: now },
      ];
      writeState(state);
      emitData();
    },

    async recordTracking(app, user, values) {
      const step = trackingStepFor(app, user);
      if (!step) throw err('You cannot update the external references for this application now.');
      const errors = validateTracking(step, values);
      if (Object.keys(errors).length) throw err('Please fix the highlighted fields.', errors);
      const extra = Object.fromEntries(step.fields.map((f) => [f.name, String(values[f.name]).trim()]));
      const state = readState();
      const now = new Date().toISOString();
      state.apps = state.apps.map((a) => (a.id === app.id ? { ...a, ...extra, status: step.to, updatedAt: now, updatedBy: user.uid } : a));
      state.histories[app.id] = [
        ...(state.histories[app.id] || []),
        { id: `h-${Date.now()}`, from: app.status, to: step.to, note: step.title, by: user.uid, byName: user.name || '', byRole: user.role, at: now },
      ];
      writeState(state);
      emitData();
    },

    async updatePayment(app, user, payment) {
      if (!canUpdatePayment(app, user)) throw err('You cannot update payment details for this application.');
      const errors = validatePayment(payment);
      if (Object.keys(errors).length) throw err('Please fix the highlighted fields.', errors);
      const state = readState();
      const now = new Date().toISOString();
      state.apps = state.apps.map((a) => (a.id === app.id ? { ...a, payment: clean(payment), updatedAt: now, updatedBy: user.uid } : a));
      writeState(state);
      emitData();
    },

    async deleteDraftApplication(app, user) {
      if (!canDeleteDraft(app, user)) throw err('Only your own Draft applications can be deleted.');
      const state = readState();
      state.apps = state.apps.filter((a) => a.id !== app.id);
      delete state.histories[app.id];
      writeState(state);
      emitData();
    },

    async reviewApplication(app, user, decision, remarks = '') {
      if (!canAdminReview(app, user)) throw err('This application is not waiting for your verification.');
      const errors = validateReview(decision, remarks);
      if (Object.keys(errors).length) throw err(Object.values(errors)[0], errors);
      const nextStatus = statusAfterReview(decision);
      const note = decision === 'reject' ? remarks.trim() : 'Approved for eROC submission';
      const state = readState();
      const now = new Date().toISOString();
      state.apps = state.apps.map((a) => (a.id === app.id
        ? {
            ...a,
            status: nextStatus,
            verifiedBy: user.uid,
            verifiedByName: user.name || '',
            verifiedAt: now,
            correctionRemarks: decision === 'reject' ? remarks.trim() : '',
            updatedAt: now,
            updatedBy: user.uid,
          }
        : a));
      state.histories[app.id] = [
        ...(state.histories[app.id] || []),
        { id: `h-${Date.now()}`, from: app.status, to: nextStatus, note, by: user.uid, byName: user.name || '', byRole: user.role, at: now },
      ];
      writeState(state);
      emitData();
    },

    async uploadDocument({ appId, docType, file, user, onProgress }) {
      const problem = validateFile(file);
      if (problem) throw err(problem);
      onProgress?.(40);
      const url = file.size <= 1.5 * 1024 * 1024 ? await readFileAsDataUrl(file) : URL.createObjectURL(file);
      onProgress?.(100);
      const safeName = file.name.replace(/[^\w.-]+/g, '_');
      return {
        name: file.name,
        path: `demo/${appId}/${docType}/${Date.now()}_${safeName}`,
        url,
        size: file.size,
        contentType: file.type,
        uploadedAt: new Date().toISOString(),
        uploadedBy: user.uid,
      };
    },

    async deleteStoredFile() {},

    resetDemoData() {
      const seeded = seedData();
      writeState(seeded);
      emitData();
    },
  };
}

