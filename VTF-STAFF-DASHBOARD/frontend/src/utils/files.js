import { api } from '../services/api';

export const MAX_MB = 5;
export function isValidFilingId(id) {
  return typeof id === 'string' && id.trim().length > 0 && !id.includes('/');
}

export function readBase64(file, maxMB = MAX_MB) {
  return new Promise((resolve, reject) => {
    if (!/\.(pdf|jpe?g|png)$/i.test(file.name)) return reject(new Error(`${file.name}: only PDF, JPG, JPEG and PNG files are allowed.`));
    if (file.size > maxMB * 1024 * 1024) return reject(new Error(`${file.name}: larger than ${maxMB} MB.`));
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1]);
    r.onerror = () => reject(new Error('Could not read the file.'));
    r.readAsDataURL(file);
  });
}
export async function uploadFiles(files, { filingId, category, lineId }) {
  if (!isValidFilingId(filingId)) throw new Error('Create or open a filing before uploading documents.');
  filingId = filingId.trim();
  const { settings } = await api('getSettings');
  for (const f of files) {
    const dataBase64 = await readBase64(f, Number(settings.maxUploadMB));
    await api('uploadDocument', { filingId, category, lineId: lineId || '', fileName: f.name, dataBase64 });
  }
}
async function fetchBlob(id) {
  const d = await api('getDocument', { id });
  const bytes = Uint8Array.from(atob(d.dataBase64), (c) => c.charCodeAt(0));
  return { blob: new Blob([bytes], { type: d.contentType }), name: d.fileName };
}
export async function previewDoc(id) { const { blob } = await fetchBlob(id); window.open(URL.createObjectURL(blob), '_blank', 'noopener'); }
export async function downloadDoc(id) {
  const { blob, name } = await fetchBlob(id);
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); URL.revokeObjectURL(a.href);
}
