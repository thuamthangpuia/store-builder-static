'use client';

import { useId, useRef, useState } from 'react';
import { api, errorText } from '@/lib/api';
import { imageAt } from '@/lib/images';
import { isSafeImageSrc } from '@/lib/rich-text';

/** An uploaded image (in this demo, a photo kept in the browser): thumbnail, Upload / Replace and Remove. */
export function ImageField({
  label,
  value,
  onChange,
  hint,
}: {
  label: string;
  value: string | null | undefined;
  onChange: (url: string | null) => void;
  hint?: string;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  async function upload(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setUploadError(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const { url } = await api<{ url: string }>('/admin/uploads/images', {
        form: fd,
      });
      if (!isSafeImageSrc(url))
        throw new Error('The upload returned a bad URL');
      onChange(url);
    } catch (err) {
      setUploadError(errorText(err));
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  }

  return (
    <div className="field" role="group" aria-labelledby={`${id}-label`}>
      <span id={`${id}-label`}>{label}</span>
      <div className="image-field">
        {value ? (
          <img src={imageAt(value, 160)} alt="" className="image-field-thumb" />
        ) : (
          <span className="image-field-thumb image-field-empty">No image</span>
        )}
        <div className="row">
          <button
            type="button"
            className="btn btn-secondary btn-small"
            disabled={busy}
            onClick={() => input.current?.click()}
          >
            {busy ? 'Uploading…' : value ? 'Replace' : 'Upload image'}
          </button>
          {value && (
            <button
              type="button"
              className="btn btn-secondary btn-small"
              disabled={busy}
              onClick={() => onChange(null)}
            >
              Remove
            </button>
          )}
        </div>
        <input
          ref={input}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          hidden
          aria-label={`Upload ${label.toLowerCase()}`}
          onChange={(e) => upload(e.target.files?.[0])}
        />
      </div>
      {hint && <small>{hint}</small>}
      {uploadError && (
        <span className="field-error" role="alert">
          {uploadError}
        </span>
      )}
    </div>
  );
}
