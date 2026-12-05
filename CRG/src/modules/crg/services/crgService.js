// All Firestore / Storage access for the CRG module. Components never talk to Firebase directly.
// Every write is checked here (friendly errors) AND by firestore.rules / storage.rules (real enforcement).
import {
  collection, deleteDoc, doc, getDoc, onSnapshot, orderBy, query, runTransaction, serverTimestamp, updateDoc, where, writeBatch,
} from 'firebase/firestore';
import { deleteObject, getDownloadURL, ref as storageRef, uploadBytesResumable } from 'firebase/storage';
import { db, storage } from '../../../firebase.js';
import { COLLECTION, ROLES, STATUS } from '../constants.js';
import { toPayload } from '../utils/formModel.js';
import { clean } from '../utils/objectPath.js';
import { validateFile, validateForSubmit } from '../utils/validation.js';
import {
  canAdminReview, canCreate, canDeleteDraft, canEditForm, canUpdatePayment, statusAfterReview, trackingStepFor, validatePayment, validateReview,
  validateTracking,
} from '../utils/workflow.js';

export class CRGError extends Error {
  constructor(message, errors = {}) { super(message); this.name = 'CRGError'; this.errors = errors; }
}

// Dev-only demo store bridge (never active in production builds or when a real Firebase user is signed in).
const activeDemoStore = (user) => {
  if (!import.meta.env?.DEV) return null;
  const store = globalThis.__CRG_DEV_STORE__;
  if (!store) return null;
  if (user) return user.isDemo ? store : null;
  return globalThis.__CRG_DEV_AUTH__?.isActive?.() && (!db || !globalThis.__CRG_FIREBASE_SIGNED_IN__) ? store : null;
};

const appRef = (id) => doc(db, COLLECTION, id);
const historyCol = (id) => collection(db, COLLECTION, id, 'history');
const stamp = (user) => ({ updatedAt: serverTimestamp(), updatedBy: user.uid });
const historyEntry = (user, from, to, note = '') => ({
  from: from ?? null, to, note, by: user.uid, byName: user.name || '', byRole: user.role, at: serverTimestamp(),
});

export const newApplicationId = () => {
  const demo = activeDemoStore();
  if (demo) return demo.newApplicationId();
  return doc(collection(db, COLLECTION)).id; // only generates an id, writes nothing
};

// Sequential reference numbers per year: CRG-2026-00001 (counter doc updated inside a transaction).
async function nextRefNo() {
  const year = new Date().getFullYear();
  const counter = doc(db, 'counters', `crg_${year}`);
  const n = await runTransaction(db, async (tx) => {
    const snap = await tx.get(counter);
    const next = (snap.exists() ? snap.data().value : 0) + 1;
    tx.set(counter, { value: next });
    return next;
  });
  return `CRG-${year}-${String(n).padStart(5, '0')}`;
}

// A status change always writes the application AND an append-only history entry in one atomic batch.
async function transition(app, user, to, extra = {}, note = '') {
  const batch = writeBatch(db);
  batch.update(appRef(app.id), { ...extra, status: to, ...stamp(user) });
  batch.set(doc(historyCol(app.id)), historyEntry(user, app.status, to, note));
  await batch.commit();
}

// ------------------------------------------------------------------ reads
export async function getApplication(id) {
  const demo = activeDemoStore();
  if (demo) return demo.getApplication(id);
  const snap = await getDoc(appRef(id));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

export function subscribeApplications(user, onData, onError) {
  const demo = activeDemoStore(user);
  if (demo) return demo.subscribeApplications(user, onData);
  const base = collection(db, COLLECTION);
  const q = user.role === ROLES.ADMIN
    ? query(base, orderBy('createdAt', 'desc'))
    : query(base, where('createdBy', '==', user.uid), orderBy('createdAt', 'desc')); // staff see only their own
  return onSnapshot(q, (snap) => onData(snap.docs.map((d) => ({ id: d.id, ...d.data() }))), onError);
}

export function subscribeApplication(id, onData, onError) {
  const demo = activeDemoStore();
  if (demo) return demo.subscribeApplication(id, onData);
  return onSnapshot(appRef(id), (snap) => onData(snap.exists() ? { id: snap.id, ...snap.data() } : null), onError);
}

export function subscribeHistory(id, onData, onError) {
  const demo = activeDemoStore();
  if (demo) return demo.subscribeHistory(id, onData);
  return onSnapshot(query(historyCol(id), orderBy('at', 'asc')),
    (snap) => onData(snap.docs.map((d) => ({ id: d.id, ...d.data() }))), onError);
}

// ----------------------------------------------------------------- staff
export async function createApplication(id, user, form) {
  const demo = activeDemoStore(user);
  if (demo) return demo.createApplication(id, user, form);
  if (!canCreate(user)) throw new CRGError('Only staff can create CRG applications.');
  const refNo = await nextRefNo();
  const batch = writeBatch(db);
  batch.set(appRef(id), {
    ...clean(toPayload(form)), refNo, status: STATUS.DRAFT, createdBy: user.uid, createdByName: user.name || '',
    createdAt: serverTimestamp(), ...stamp(user),
  });
  batch.set(doc(historyCol(id)), historyEntry(user, null, STATUS.DRAFT, 'Draft created'));
  await batch.commit();
  return refNo;
}

export async function saveDraft(app, user, form) {
  const demo = activeDemoStore(user);
  if (demo) return demo.saveDraft(app, user, form);
  if (!canEditForm(app, user)) throw new CRGError('You can edit only your own applications while they are Draft or Correction Required.');
  await updateDoc(appRef(app.id), { ...clean(toPayload(form)), ...stamp(user) });
}

export async function updateDocuments(app, user, documents) {
  const demo = activeDemoStore(user);
  if (demo) return demo.updateDocuments(app, user, documents);
  if (!canEditForm(app, user)) throw new CRGError('Documents can be changed only while the application is Draft or Correction Required.');
  await updateDoc(appRef(app.id), { documents: clean(documents), ...stamp(user) });
}

export async function submitForVerification(app, user, form) {
  const demo = activeDemoStore(user);
  if (demo) return demo.submitForVerification(app, user, form);
  if (!canEditForm(app, user)) throw new CRGError('You cannot submit this application.');
  const check = validateForSubmit(form);
  if (!check.ok) throw new CRGError('Please complete all required fields and documents.', check.errors);
  const note = app.status === STATUS.CORRECTION ? 'Resubmitted after correction' : 'Submitted for verification';
  await transition(app, user, STATUS.PENDING, { ...clean(toPayload(form)), submittedAt: serverTimestamp() }, note);
}

export async function recordTracking(app, user, values) {
  const demo = activeDemoStore(user);
  if (demo) return demo.recordTracking(app, user, values);
  const step = trackingStepFor(app, user);
  if (!step) throw new CRGError('You cannot update the external references for this application now.');
  const errors = validateTracking(step, values);
  if (Object.keys(errors).length) throw new CRGError('Please fix the highlighted fields.', errors);
  const extra = Object.fromEntries(step.fields.map((f) => [f.name, String(values[f.name]).trim()]));
  await transition(app, user, step.to, extra, step.title);
}

export async function updatePayment(app, user, payment) {
  const demo = activeDemoStore(user);
  if (demo) return demo.updatePayment(app, user, payment);
  if (!canUpdatePayment(app, user)) throw new CRGError('You cannot update payment details for this application.');
  const errors = validatePayment(payment);
  if (Object.keys(errors).length) throw new CRGError('Please fix the highlighted fields.', errors);
  await updateDoc(appRef(app.id), { payment: clean(payment), ...stamp(user) });
}

export async function deleteDraftApplication(app, user) {
  const demo = activeDemoStore(user);
  if (demo) return demo.deleteDraftApplication(app, user);
  if (!canDeleteDraft(app, user)) throw new CRGError('Only your own Draft applications can be deleted.');
  const files = Object.values(app.documents || {}).flat().filter((f) => f?.path);
  await Promise.all(files.map((f) => deleteStoredFile(f.path).catch(() => {})));
  await deleteDoc(appRef(app.id));
}

// ----------------------------------------------------------------- admin
export async function reviewApplication(app, user, decision, remarks = '') {
  const demo = activeDemoStore(user);
  if (demo) return demo.reviewApplication(app, user, decision, remarks);
  if (!canAdminReview(app, user)) throw new CRGError('This application is not waiting for your verification.');
  const errors = validateReview(decision, remarks);
  if (Object.keys(errors).length) throw new CRGError(Object.values(errors)[0], errors);
  const extra = {
    verifiedBy: user.uid, verifiedByName: user.name || '', verifiedAt: serverTimestamp(),
    correctionRemarks: decision === 'reject' ? remarks.trim() : '',
  };
  await transition(app, user, statusAfterReview(decision), extra, decision === 'reject' ? remarks.trim() : 'Approved for eROC submission');
}

function mapStorageUploadError(err) {
  const code = err?.code || '';
  if (code === 'storage/unauthorized') return 'You are not allowed to upload this file. Ensure the application is Draft or Correction Required.';
  if (code === 'storage/bucket-not-found' || code === 'storage/project-not-found') {
    return 'Firebase Storage bucket is not provisioned or configured. Check VITE_FIREBASE_STORAGE_BUCKET or use the local Storage Emulator.';
  }
  if (code === 'storage/retry-limit-exceeded' || code === 'storage/canceled') {
    return 'Upload timed out or was cancelled. Check network/CORS or use the local Firebase Storage Emulator.';
  }
  return `Upload failed${code ? ` (${code})` : ''}. Verify Firebase Storage is provisioned and try again.`;
}

// ------------------------------------------------------------- documents
export function uploadDocument({ appId, docType, file, user, onProgress }) {
  const demo = activeDemoStore(user);
  if (demo) return demo.uploadDocument({ appId, docType, file, user, onProgress });
  const problem = validateFile(file);
  if (problem) return Promise.reject(new CRGError(problem));
  const safeName = file.name.replace(/[^\w.-]+/g, '_');
  const path = `crg/${appId}/${docType}/${Date.now()}_${safeName}`;
  const task = uploadBytesResumable(storageRef(storage, path), file, { contentType: file.type });
  return new Promise((resolve, reject) => {
    task.on('state_changed',
      (s) => onProgress?.(s.totalBytes ? Math.round((100 * s.bytesTransferred) / s.totalBytes) : 0),
      (err) => reject(new CRGError(mapStorageUploadError(err))),
      async () => {
        try {
          const url = await getDownloadURL(task.snapshot.ref);
          resolve({ name: file.name, path, url, size: file.size, contentType: file.type, uploadedAt: new Date().toISOString(), uploadedBy: user.uid });
        } catch (err) {
          reject(new CRGError(mapStorageUploadError(err)));
        }
      });
  });
}

export async function deleteStoredFile(path) {
  const demo = activeDemoStore();
  if (demo) return demo.deleteStoredFile(path);
  try { await deleteObject(storageRef(storage, path)); } catch (e) { if (e.code !== 'storage/object-not-found') throw e; }
}
