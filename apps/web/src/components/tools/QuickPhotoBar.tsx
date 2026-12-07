import { useEffect, useState } from 'preact/hooks';

export interface UploadedPhoto {
  dataUrl: string;
  originalUrl?: string;
  width: number;
  height: number;
  kb: number;
  name: string;
}

export async function resizeImageForVision(file: File, maxDim = 512): Promise<UploadedPhoto> {
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx?.drawImage(bitmap, 0, 0, width, height);
    const dataUrl = canvas.toDataURL('image/webp', 0.8);
    const originalUrl = URL.createObjectURL(file);
    const kb = Math.round((dataUrl.length * 3) / 4 / 1024);
    return { dataUrl, originalUrl, width, height, kb, name: file.name };
  } finally {
    bitmap.close();
  }
}

interface Props {
  photo: UploadedPhoto | null;
  onChange: (photo: UploadedPhoto | null) => void;
  onTrySample?: () => void;
  disabled?: boolean;
  label?: string;
}

export default function QuickPhotoBar({
  photo,
  onChange,
  onTrySample,
  disabled = false,
  label = 'Drop a product photo here, or upload from phone or desktop',
}: Props) {
  const [error, setError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  useEffect(() => {
    const url = photo?.originalUrl;
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [photo?.originalUrl]);

  const handleFile = async (file: File | undefined) => {
    if (disabled || !file) return;
    if (!file.type.startsWith('image/')) {
      setError('Please upload an image file (JPG, PNG, or WebP).');
      return;
    }
    if (file.size > 12 * 1024 * 1024) {
      setError('Image is larger than 12 MB. Please pick a smaller file.');
      return;
    }
    setError(null);
    try {
      const resized = await resizeImageForVision(file, 512);
      onChange(resized);
    } catch {
      setError('Could not read that image. Try JPG, PNG, or WebP.');
    }
  };

  return (
    <div
      onDragOver={(e) => {
        if (disabled) return;
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        if (disabled) return;
        const file = e.dataTransfer?.files?.[0];
        if (file) void handleFile(file);
      }}
      onPaste={(e) => {
        if (disabled) return;
        const item = Array.from(e.clipboardData?.items ?? []).find((i) => i.type.startsWith('image/'));
        if (item) void handleFile(item.getAsFile() ?? undefined);
      }}
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: '18px',
        padding: photo ? '16px 20px' : '28px 24px',
        borderRadius: 0,
        border: isDragging ? '2px dashed var(--primary)' : '1px dashed var(--border-strong)',
        background: isDragging ? 'var(--primary-soft)' : 'var(--surface)',
        transition: 'border-color var(--dur-fast) var(--ease-out), background-color var(--dur-fast) var(--ease-out)',
      }}
    >
      {photo ? (
        <img
          src={photo.dataUrl}
          alt="Product preview"
          width={72}
          height={72}
          style={{
            width: '72px',
            height: '72px',
            objectFit: 'cover',
            borderRadius: 0,
            border: '1px solid var(--border)',
          }}
        />
      ) : (
        <div
          style={{
            width: '60px',
            height: '60px',
            borderRadius: 0,
            border: '1px solid var(--border)',
            background: 'var(--elevated)',
            display: 'grid',
            placeItems: 'center',
            color: 'var(--muted)',
            flexShrink: 0,
          }}
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <rect x="3" y="3" width="18" height="18" rx="2" />
            <circle cx="9" cy="9" r="1.5" />
            <path d="m21 15-5-5L5 21" />
          </svg>
        </div>
      )}

      <div style={{ flex: '1 1 240px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <div>
          <div style={{ fontSize: '15px', fontWeight: 600, color: 'var(--text)' }}>
            {photo ? `Photo ready (${photo.width}×${photo.height} · ${photo.kb} KB)` : label}
          </div>
          {!photo && (
            <div class="meta" style={{ marginTop: '2px' }}>
              JPG, PNG, or WebP · Deleted automatically right after generation
            </div>
          )}
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
          <label class="btn btn-ink btn-sm" style={{ cursor: disabled ? 'not-allowed' : 'pointer', opacity: disabled ? 0.6 : 1 }}>
            {photo ? 'Change photo' : 'Upload photo'}
            <input
              type="file"
              accept="image/*"
              disabled={disabled}
              style={{ display: 'none' }}
              onChange={(e) => {
                const input = e.target as HTMLInputElement;
                void handleFile(input.files?.[0]);
                input.value = '';
              }}
            />
          </label>
          <label class="btn btn-secondary btn-sm" style={{ cursor: disabled ? 'not-allowed' : 'pointer', opacity: disabled ? 0.6 : 1 }}>
            Camera
            <input
              type="file"
              accept="image/*"
              capture="environment"
              disabled={disabled}
              style={{ display: 'none' }}
              onChange={(e) => {
                const input = e.target as HTMLInputElement;
                void handleFile(input.files?.[0]);
                input.value = '';
              }}
            />
          </label>
          {!photo && onTrySample && (
            <button
              type="button"
              class="btn btn-secondary btn-sm"
              disabled={disabled}
              onClick={onTrySample}
            >
              Try sample photo
            </button>
          )}
          {photo && (
            <button type="button" class="btn btn-ghost btn-sm" disabled={disabled} onClick={() => onChange(null)}>
              Remove
            </button>
          )}
        </div>
        {error && <span class="badge badge-fail" style={{ width: 'fit-content' }}>{error}</span>}
      </div>
    </div>
  );
}
