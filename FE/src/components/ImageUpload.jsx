import { useId, useRef, useState } from 'react';
import api, { errorMessage } from '../lib/api';
import { imageUrl } from '../lib/format';
import { useToast } from '../context/ToastContext';
import { Spinner } from './ui';

const TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const MAX_BYTES = 2 * 1024 * 1024;
const MAX_SIDE = 1600;

// Big photos straight from a phone are scaled down in the browser before upload,
// so they load fast in the store and stay under the 2 MB limit.
const shrink = async (file) => {
  if (file.type === 'image/gif') return file; // keep animations as they are
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  if (scale === 1 && file.size <= MAX_BYTES / 2) {
    bitmap.close();
    return file;
  }
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const type = file.type === 'image/png' ? 'image/png' : 'image/webp';
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, type, 0.85));
  return blob && blob.size < file.size ? blob : file;
};

/**
 * Picture field for the admin: upload from the computer, or paste a link.
 * value / onChange hold the picture address ("/api/images/…", "https://…" or "/file.jpg").
 */
const ImageUpload = ({ value, onChange, label = 'Picture', hint, error, size = 'h-20 w-20', allowLink = true }) => {
  const toast = useToast();
  const input = useRef(null);
  const id = useId();
  const [busy, setBusy] = useState(false);
  const [showLink, setShowLink] = useState(false);

  const pick = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!TYPES.includes(file.type)) {
      toast.error('Choose a JPG, PNG, WebP or GIF picture');
      return;
    }
    setBusy(true);
    try {
      const body = await shrink(file).catch(() => file);
      if (body.size > MAX_BYTES) throw new Error('This picture is larger than 2 MB. Choose a smaller one');
      const { data } = await api.post('/admin/uploads', body, { headers: { 'Content-Type': body.type || file.type }, timeout: 60000 });
      onChange(data.url);
      toast.success('Picture uploaded');
    } catch (err) {
      toast.error(err instanceof Error && !err.isAxiosError ? err.message : errorMessage(err, 'Upload failed. Please try again'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      {label && <p className="label">{label}</p>}
      <div className="flex items-start gap-3">
        <div className={`flex shrink-0 items-center justify-center overflow-hidden rounded-md border border-gray-200 bg-white ${size}`}>
          {busy ? (
            <Spinner className="h-5 w-5 text-brand-600" />
          ) : value ? (
            <img src={imageUrl(value)} alt="" className="max-h-full max-w-full object-contain" />
          ) : (
            <svg className="h-7 w-7 text-gray-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
              <rect x="3" y="4" width="18" height="16" rx="2" />
              <circle cx="9" cy="10" r="2" />
              <path d="m21 16-5-5-9 9" />
            </svg>
          )}
        </div>
        <div className="min-w-0 grow space-y-2">
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-outline px-3 py-1.5 text-sm" onClick={() => input.current?.click()} disabled={busy}>
              {value ? 'Change picture' : 'Upload picture'}
            </button>
            {allowLink && !showLink && (
              <button type="button" className="btn-ghost px-3 py-1.5 text-sm" onClick={() => setShowLink(true)}>
                Paste a link
              </button>
            )}
            {value && (
              <button type="button" className="btn-ghost px-3 py-1.5 text-sm text-red-600" onClick={() => onChange('')} disabled={busy}>
                Remove
              </button>
            )}
          </div>
          {allowLink && showLink && (
            <input
              id={id}
              className="input"
              value={value}
              onChange={(e) => onChange(e.target.value.trim())}
              placeholder="https://… or /image.jpg"
              aria-label={`${label} link`}
            />
          )}
          <p className="text-xs text-gray-500">{hint || 'JPG, PNG, WebP or GIF. Large photos are resized automatically.'}</p>
          {error && <p className="field-error">{error}</p>}
        </div>
      </div>
      <input ref={input} type="file" accept={TYPES.join(',')} className="hidden" onChange={pick} tabIndex={-1} aria-hidden="true" />
    </div>
  );
};

export default ImageUpload;
