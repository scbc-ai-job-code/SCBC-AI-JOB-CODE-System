import { useEffect, useRef, useState } from 'react';

export default function SignaturePad({ value = '', onChange, label = 'Client Signature', required = false }) {
  const canvasRef = useRef(null);
  const isDrawingRef = useRef(false);
  const lastLoadedRef = useRef('');
  const [hasStroke, setHasStroke] = useState(Boolean(value));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    if (!value) {
      if (lastLoadedRef.current) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        lastLoadedRef.current = '';
        setHasStroke(false);
      }
      return;
    }

    if (value !== lastLoadedRef.current) {
      const img = new Image();
      img.onload = () => {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        lastLoadedRef.current = value;
        setHasStroke(true);
      };
      img.src = value;
    }
  }, [value]);

  const getCoords = (event) => {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (event) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.setPointerCapture(event.pointerId);
    const ctx = canvas.getContext('2d');
    const { x, y } = getCoords(event);

    ctx.strokeStyle = '#F8FAFC';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
    isDrawingRef.current = true;
    setHasStroke(true);
  };

  const handlePointerMove = (event) => {
    if (!isDrawingRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const { x, y } = getCoords(event);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const finishStroke = (event) => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (event?.pointerId !== undefined && canvas.hasPointerCapture(event.pointerId)) {
      canvas.releasePointerCapture(event.pointerId);
    }
    const dataUrl = canvas.toDataURL('image/png');
    lastLoadedRef.current = dataUrl;
    onChange?.(dataUrl);
  };

  const handleClear = () => {
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    lastLoadedRef.current = '';
    setHasStroke(false);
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
        className="relative overflow-hidden"
        style={{
          background: 'rgba(11, 15, 25, 0.7)',
          border: '1px solid var(--line)',
          borderRadius: '12px',
        }}
      >
        <canvas
          ref={canvasRef}
          width={560}
          height={180}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishStroke}
          onPointerCancel={finishStroke}
          style={{
            display: 'block',
            width: '100%',
            height: '180px',
            touchAction: 'none',
            cursor: 'crosshair',
          }}
        />
        {!hasStroke && (
          <div
            className="pointer-events-none absolute inset-0 flex items-center justify-center text-xs"
            style={{ color: 'var(--muted)' }}
          >
            Sign inside this box
          </div>
        )}
      </div>
      <div className="flex items-center justify-between mt-2">
        <span className="text-xs" style={{ color: hasStroke ? 'var(--emerald)' : 'var(--muted)' }}>
          {hasStroke ? 'Signature captured (PNG base64)' : 'Awaiting signature'}
        </span>
        <button type="button" className="btn text-xs py-1.5 px-3" onClick={handleClear}>
          Clear
        </button>
      </div>
    </div>
  );
}
