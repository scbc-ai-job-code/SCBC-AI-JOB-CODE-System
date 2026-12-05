import { useRef, useState } from 'react';
import DocumentPreviewModal, { downloadStoredFile } from './DocumentPreviewModal.jsx';
import { deleteStoredFile, uploadDocument } from '../services/crgService.js';
import { formatDate } from '../utils/format.js';

// Upload + preview + download + replace + remove for ONE document type.
export default function DocumentUploader({
  docType, label, multiple, items = [], onChange, ensureApplication, appId, user, disabled, error,
}) {
  const input = useRef(null);
  const replaceInput = useRef(null);
  const [replaceTarget, setReplaceTarget] = useState(null);
  const [previewFile, setPreviewFile] = useState(null);
  const [progress, setProgress] = useState(null);
  const [problem, setProblem] = useState('');

  const handleFiles = async (fileList) => {
    setProblem('');
    const files = Array.from(fileList || []).slice(0, multiple ? 10 : 1);
    if (!files.length) return;
    let next = multiple ? [...items] : [];
    const oldItems = !multiple ? [...items] : [];
    try {
      if (ensureApplication) await ensureApplication();
      for (const file of files) {
        const meta = await uploadDocument({ appId, docType, file, user, onProgress: setProgress });
        next = [...next, meta];
      }
      await onChange(next);
      if (oldItems.length) {
        await Promise.all(oldItems.map((it) => deleteStoredFile(it.path).catch(() => {})));
      }
    } catch (e) {
      setProblem(e.message || 'Upload failed.');
    } finally {
      setProgress(null);
      if (input.current) input.current.value = '';
    }
  };

  const handleReplace = async (fileList) => {
    const file = fileList?.[0];
    const target = replaceTarget;
    setReplaceTarget(null);
    if (!file || !target) return;
    setProblem('');
    try {
      if (ensureApplication) await ensureApplication();
      const meta = await uploadDocument({ appId, docType, file, user, onProgress: setProgress });
      const next = items.map((it) => (it.path === target.path ? meta : it));
      await onChange(next);
      await deleteStoredFile(target.path).catch(() => {});
    } catch (e) {
      setProblem(e.message || 'Could not replace the file.');
    } finally {
      setProgress(null);
      if (replaceInput.current) replaceInput.current.value = '';
    }
  };

  const remove = async (item) => {
    setProblem('');
    try {
      await onChange(items.filter((it) => it.path !== item.path));
      await deleteStoredFile(item.path).catch(() => {});
    } catch {
      setProblem('Could not remove the file.');
    }
  };

  return (
    <div className="card mb-3">
      <div className="card-body">
        <div className="d-flex justify-content-between align-items-center mb-2">
          <strong>{label}<span className="text-danger"> *</span></strong>
          <span className={`badge bg-${items.length ? 'success' : 'secondary'}`}>{items.length ? 'Uploaded' : 'Missing'}</span>
        </div>
        {!disabled && (
          <>
            <input ref={input} type="file" className={`form-control${error ? ' is-invalid' : ''}`} accept="application/pdf,image/jpeg,image/png" multiple={multiple}
              disabled={progress !== null} onChange={(e) => handleFiles(e.target.files)} aria-label={`Upload ${label}`} />
            <input ref={replaceInput} type="file" className="d-none" accept="application/pdf,image/jpeg,image/png"
              disabled={progress !== null} onChange={(e) => handleReplace(e.target.files)} aria-label={`Replace ${label}`} />
          </>
        )}
        {progress !== null && <div className="progress mt-2"><div className="progress-bar" style={{ width: `${progress}%` }}>{progress}%</div></div>}
        {(error || problem) && <div className="text-danger small mt-1">{problem || error}</div>}
        <ul className="list-unstyled mt-2 mb-0">
          {items.map((it) => (
            <li key={it.path} className="d-flex align-items-center flex-wrap gap-2 py-1 border-bottom">
              {it.contentType?.startsWith('image/') && <img src={it.url} alt="" style={{ width: 40, height: 40, objectFit: 'cover' }} className="rounded border" />}
              <button type="button" className="btn btn-link p-0 text-start flex-grow-1 text-truncate" onClick={() => setPreviewFile(it)}>
                {it.name}
              </button>
              <small className="text-muted">{formatDate(it.uploadedAt)}</small>
              <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setPreviewFile(it)}>Preview</button>
              <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => downloadStoredFile(it)}>Download</button>
              {!disabled && (
                <button type="button" className="btn btn-sm btn-outline-warning" disabled={progress !== null}
                  onClick={() => { setReplaceTarget(it); replaceInput.current?.click(); }}>Replace</button>
              )}
              {!disabled && (
                <button type="button" className="btn btn-sm btn-outline-danger" disabled={progress !== null} onClick={() => remove(it)}>Remove</button>
              )}
            </li>
          ))}
        </ul>
        <div className="form-text">PDF, JPG or PNG, up to 10 MB.</div>
      </div>
      <DocumentPreviewModal file={previewFile} onClose={() => setPreviewFile(null)} />
    </div>
  );
}
