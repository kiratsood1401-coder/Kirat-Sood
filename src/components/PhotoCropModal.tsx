import React, { useRef, useState } from 'react';
import { ZoomIn, ZoomOut, RotateCcw, Check, X, ArrowUp, ArrowDown, ArrowLeft, ArrowRight } from 'lucide-react';
import { cropPhotoOnDevice } from '../utils/artworkGenerator';

interface PhotoCropModalProps {
  sourceDataUrl: string;
  onConfirm: (croppedDataUrl: string) => void;
  onCancel: () => void;
}

export const PhotoCropModal: React.FC<PhotoCropModalProps> = ({
  sourceDataUrl,
  onConfirm,
  onCancel,
}) => {
  const [zoom, setZoom] = useState(1.1);
  const [panX, setPanX] = useState(0);
  const [panY, setPanY] = useState(0);
  const [busy, setBusy] = useState(false);
  const dragStartRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);

  const clamp = (val: number) => Math.max(-1, Math.min(1, val));

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStartRef.current = { x: e.clientX, y: e.clientY, panX, panY };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStartRef.current) return;
    const dx = (e.clientX - dragStartRef.current.x) / 140;
    const dy = (e.clientY - dragStartRef.current.y) / 105;
    setPanX(clamp(dragStartRef.current.panX + dx));
    setPanY(clamp(dragStartRef.current.panY + dy));
  };

  const handlePointerUp = () => {
    dragStartRef.current = null;
  };

  const handleApply = async () => {
    setBusy(true);
    try {
      const cropped = await cropPhotoOnDevice(sourceDataUrl, zoom, panX, panY);
      onConfirm(cropped);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="crop-modal-title"
    >
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="crop-modal-title" className="font-display text-xl font-bold text-slate-900 dark:text-white">
              Frame Your Photo
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              Drag or use the controls below to center your face or subject. Cropping happens locally on this device.
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white focus-visible:outline-2 focus-visible:outline-slate-900 dark:focus-visible:outline-slate-200"
            aria-label="Close photo cropper"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Preview viewport (4:3 card artwork ratio) */}
        <div
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          className="relative mt-4 aspect-[4/3] w-full cursor-grab overflow-hidden rounded-xl border-2 border-slate-900 bg-slate-900 dark:border-slate-700 active:cursor-grabbing touch-none"
        >
          <img
            src={sourceDataUrl}
            alt="Crop preview"
            draggable={false}
            className="h-full w-full object-cover select-none"
            style={{
              transform: `scale(${zoom}) translate(${panX * 18}%, ${panY * 18}%)`,
              transformOrigin: 'center center',
            }}
          />
          <div
            className="pointer-events-none absolute inset-0 border border-white/40"
            aria-hidden="true"
          />
        </div>

        {/* Zoom & Keyboard Pan Controls */}
        <div className="mt-4 space-y-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(1, Number((z - 0.15).toFixed(2))))}
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-slate-900"
              aria-label="Zoom out"
            >
              <ZoomOut className="h-4 w-4" />
            </button>
            <label className="flex flex-1 flex-col text-xs font-medium text-slate-700 dark:text-slate-300">
              <span className="mb-1 flex justify-between">
                <span>Zoom</span>
                <span className="font-mono-tabular">{zoom.toFixed(2)}×</span>
              </span>
              <input
                type="range"
                min={1}
                max={2.6}
                step={0.05}
                value={zoom}
                onChange={(e) => setZoom(parseFloat(e.target.value))}
                className="w-full accent-slate-900 dark:accent-white"
              />
            </label>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2.6, Number((z + 0.15).toFixed(2))))}
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-slate-900"
              aria-label="Zoom in"
            >
              <ZoomIn className="h-4 w-4" />
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1" role="group" aria-label="Move crop frame">
              <button
                type="button"
                onClick={() => setPanX((x) => clamp(x - 0.18))}
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                aria-label="Pan left"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setPanY((y) => clamp(y - 0.18))}
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                aria-label="Pan up"
              >
                <ArrowUp className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setPanY((y) => clamp(y + 0.18))}
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                aria-label="Pan down"
              >
                <ArrowDown className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setPanX((x) => clamp(x + 0.18))}
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                aria-label="Pan right"
              >
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setZoom(1.1);
                setPanX(0);
                setPanY(0);
              }}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Reset Framing
            </button>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-end gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[42px] rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={handleApply}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-slate-900 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-white dark:text-slate-950 dark:hover:bg-slate-200 disabled:opacity-60"
          >
            <Check className="h-4 w-4" aria-hidden="true" />
            {busy ? 'Cropping...' : 'Use Cropped Photo'}
          </button>
        </div>
      </div>
    </div>
  );
};
