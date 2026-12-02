import { useMemo, useRef, useState } from 'react';
import { getDownloadURL, ref, uploadBytesResumable } from 'firebase/storage';
import { isFirebaseConfigured, isStorageEnabled, storage } from '../services/firebase';

const IMAGE_PATTERN = /\.(png|jpe?g|gif|webp|bmp|svg)(\?.*)?$/i;
const MAX_INLINE_NON_IMAGE_BYTES = 250 * 1024;

function extractFileName(url) {
  if (!url) return '';
  if (url.startsWith('data:')) return 'Uploaded file';
  try {
    const clean = decodeURIComponent(url.split('?')[0]);
    const parts = clean.split('/');
    return parts[parts.length - 1] || 'Uploaded file';
  } catch {
    return 'Uploaded file';
  }
}

function readAsCompressedDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read selected file.'));
    reader.onload = () => {
      const result = String(reader.result || '');
      if (!file.type.startsWith('image/')) {
        if (file.size > MAX_INLINE_NON_IMAGE_BYTES) {
          reject(
            new Error(
              'Without Firebase Storage (Spark free plan), non-image files must be under 250 KB. Please upload an image (JPG/PNG) instead.'
            )
          );
          return;
        }
        resolve(result);
        return;
      }

      const img = new Image();
      img.onerror = () => resolve(result);
      img.onload = () => {
        const maxDim = 900;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.72));
      };
      img.src = result;
    };
    reader.readAsDataURL(file);
  });
}

export default function FileUpload({
  label,
  value = '',
  onChange,
  required = false,
  folder = 'lpr-documents',
  accept = 'image/*,.pdf,.doc,.docx',
}) {
  const inputRef = useRef(null);
  const [fileName, setFileName] = useState('');
  const [isImageFile, setIsImageFile] = useState(false);
  const [progress, setProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  const displayName = useMemo(() => {
    if (fileName) return fileName;
    return extractFileName(value);
  }, [fileName, value]);

  const showImagePreview = useMemo(() => {
    if (!value) return false;
    if (isImageFile) return true;
    return value.startsWith('data:image/') || IMAGE_PATTERN.test(value);
  }, [value, isImageFile]);

  const fallbackInlineUpload = async (file) => {
    try {
      setProgress(50);
      const dataUrl = await readAsCompressedDataUrl(file);
      setProgress(100);
      setUploading(false);
      onChange?.(dataUrl);
    } catch (err) {
      setUploading(false);
      setProgress(0);
      setError(err?.message || 'Failed to process file.');
    }
  };

  const handleFileChange = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setError('');
    setFileName(file.name);
    setIsImageFile(file.type.startsWith('image/'));
    setUploading(true);
    setProgress(0);

    if (!isFirebaseConfigured || !isStorageEnabled) {
      fallbackInlineUpload(file);
      return;
    }

    const safeName = `${Date.now()}_${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
    const storageRef = ref(storage, `${folder}/${safeName}`);
    const uploadTask = uploadBytesResumable(storageRef, file);

    uploadTask.on(
      'state_changed',
      (snapshot) => {
        const pct = snapshot.totalBytes
          ? Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100)
          : 0;
        setProgress(pct);
      },
      () => {
        fallbackInlineUpload(file);
      },
      async () => {
        try {
          const downloadUrl = await getDownloadURL(uploadTask.snapshot.ref);
          setProgress(100);
          setUploading(false);
          onChange?.(downloadUrl);
        } catch (err) {
          setUploading(false);
          setError(err?.message || 'Could not retrieve download URL.');
        }
      }
    );
  };

  const handleClear = () => {
    setFileName('');
    setIsImageFile(false);
    setProgress(0);
    setError('');
    if (inputRef.current) inputRef.current.value = '';
    onChange?.('');
  };

  return (
    <div className="field">
      {label && (
        <label>
          {label}
          {required ? ' *' : ''}
        </label>
      )}

      <div
        className="p-3.5 space-y-3"
        style={{
          background: 'rgba(11, 15, 25, 0.7)',
          border: '1px solid var(--line)',
          borderRadius: '12px',
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <input
            ref={inputRef}
            type="file"
            accept={accept}
            required={required && !value}
            onChange={handleFileChange}
            className="text-xs"
            style={{ border: 0, background: 'transparent', padding: 0, width: 'auto' }}
          />
          {value && (
            <button type="button" className="btn text-xs py-1 px-2.5" onClick={handleClear}>
              Remove
            </button>
          )}
        </div>

        {(displayName || uploading) && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="truncate max-w-[260px]" style={{ color: 'var(--text)' }}>
                {displayName}
              </span>
              <span style={{ color: uploading ? 'var(--gold)' : 'var(--emerald)' }}>
                {uploading ? `Uploading ${progress}%` : value ? 'Uploaded (100%)' : `${progress}%`}
              </span>
            </div>

            {(uploading || progress > 0) && (
              <div
                className="w-full h-2 rounded-full overflow-hidden"
                style={{ background: 'rgba(148, 163, 184, 0.16)' }}
              >
                <div
                  className="h-full transition-all duration-200"
                  style={{
                    width: `${progress}%`,
                    background: 'linear-gradient(90deg, var(--gold), var(--emerald))',
                  }}
                />
              </div>
            )}
          </div>
        )}

        {error && (
          <div className="text-xs" style={{ color: 'var(--bad)' }}>
            {error}
          </div>
        )}

        {showImagePreview && (
          <div className="pt-1">
            <img
              src={value}
              alt={displayName || 'Uploaded preview'}
              className="max-h-40 rounded-lg object-contain"
              style={{ border: '1px solid var(--line)' }}
            />
          </div>
        )}
      </div>
    </div>
  );
}