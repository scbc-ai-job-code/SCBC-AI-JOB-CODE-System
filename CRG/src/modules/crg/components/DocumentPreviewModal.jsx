import { useEffect } from 'react';

export async function downloadStoredFile(file) {
  if (!file?.url) return;
  try {
    const res = await fetch(file.url);
    if (!res.ok) throw new Error('Fetch failed');
    const blob = await res.blob();
    const objectUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = objectUrl;
    a.download = file.name || 'document';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(objectUrl);
  } catch {
    const a = document.createElement('a');
    a.href = file.url;
    a.download = file.name || 'document';
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    document.body.appendChild(a);
    a.click();
    a.remove();
  }
}

export default function DocumentPreviewModal({ file, onClose }) {
  useEffect(() => {
    if (!file) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [file, onClose]);

  if (!file) return null;
  const isImage = file.contentType?.startsWith('image/') || /\.(png|jpe?g)$/i.test(file.name || '');

  return (
    <div className="modal fade show d-block" tabIndex="-1" role="dialog" aria-modal="true" style={{ backgroundColor: 'rgba(0,0,0,0.55)' }} onClick={onClose}>
      <div className="modal-dialog modal-lg modal-dialog-centered" onClick={(e) => e.stopPropagation()}>
        <div className="modal-content">
          <div className="modal-header">
            <h5 className="modal-title text-truncate">{file.name}</h5>
            <button type="button" className="btn-close" aria-label="Close" onClick={onClose} />
          </div>
          <div className="modal-body text-center">
            {isImage ? (
              <img src={file.url} alt={file.name} className="img-fluid rounded" style={{ maxHeight: '70vh' }} />
            ) : (
              <iframe title={file.name} src={file.url} style={{ width: '100%', height: '70vh', border: 0 }} />
            )}
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-outline-primary" onClick={() => downloadStoredFile(file)}>Download</button>
            <a href={file.url} target="_blank" rel="noopener noreferrer" className="btn btn-outline-secondary">Open in New Tab</a>
            <button type="button" className="btn btn-secondary" onClick={onClose}>Close</button>
          </div>
        </div>
      </div>
    </div>
  );
}
