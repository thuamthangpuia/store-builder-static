'use client';

import { createContext, useContext, useId, useRef, useState } from 'react';
import { api, errorText } from '@/lib/api';
import { isSafeImageSrc, type RichTextDoc } from '@/lib/rich-text';
import { imageAt } from '@/lib/images';
import type { SectionLink } from '@/lib/sections';
import { errorAt, type FieldErrors } from '@/lib/site-editor';
import { RichTextEditor } from '@/components/dash/RichTextEditor';

/*
 * Form fields for the site editor. Each field finds its own error by owner
 * (a section id, or "theme") and settings path. Errors from the editor's own
 * checks show once the field has been left (on blur) or after the merchant
 * pressed Save; errors from the API always show.
 */

export type ErrorState = {
  client: FieldErrors;
  server: FieldErrors;
  /** Show every client error, touched or not (after Save was pressed). */
  showAll: boolean;
};

export const ErrorsContext = createContext<ErrorState>({
  client: {},
  server: {},
  showAll: false,
});

/** The field's error message (if it should show) and an onBlur to call. */
export function useFieldError(owner: string, path: (string | number)[]) {
  const { client, server, showAll } = useContext(ErrorsContext);
  const [touched, setTouched] = useState(false);
  const serverError = errorAt(server, owner, path);
  const clientError = errorAt(client, owner, path);
  const error = serverError ?? (touched || showAll ? clientError : undefined);
  return { error, onBlur: () => setTouched(true) };
}

export function FieldError({ id, error }: { id: string; error?: string }) {
  if (!error) return null;
  return (
    <span id={id} className="field-error" role="alert">
      {error}
    </span>
  );
}

type Owned = { owner: string; path: (string | number)[] };

export function TextField({
  owner,
  path,
  label,
  value,
  onChange,
  maxLength,
  hint,
  multiline,
  placeholder,
}: Owned & {
  label: string;
  value: string;
  onChange: (v: string) => void;
  maxLength: number;
  hint?: string;
  multiline?: boolean;
  placeholder?: string;
}) {
  const id = useId();
  const { error, onBlur } = useFieldError(owner, path);
  const describedBy =
    [error ? `${id}-err` : '', hint ? `${id}-hint` : '']
      .filter(Boolean)
      .join(' ') || undefined;
  const common = {
    id,
    value,
    maxLength,
    placeholder,
    onBlur,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': describedBy,
  };
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {multiline ? (
        <textarea
          className="textarea textarea-short"
          {...common}
          onChange={(e) => onChange(e.target.value)}
        />
      ) : (
        <input
          className="input"
          {...common}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
      {hint && <small id={`${id}-hint`}>{hint}</small>}
      <FieldError id={`${id}-err`} error={error} />
    </div>
  );
}

/** Link text and target side by side (buttons, menu and footer links). */
export function LinkFields({
  owner,
  path,
  value,
  onChange,
  labelText = 'Link text',
  hrefText = 'Link to',
}: Owned & {
  value: SectionLink;
  onChange: (v: SectionLink) => void;
  labelText?: string;
  hrefText?: string;
}) {
  return (
    <div className="grid-2">
      <TextField
        owner={owner}
        path={[...path, 'label']}
        label={labelText}
        value={value.label}
        maxLength={60}
        onChange={(label) => onChange({ ...value, label })}
      />
      <TextField
        owner={owner}
        path={[...path, 'href']}
        label={hrefText}
        value={value.href}
        maxLength={2000}
        placeholder="/products or https://…"
        onChange={(href) => onChange({ ...value, href })}
      />
    </div>
  );
}

export function SelectField<T extends string>({
  label,
  value,
  options,
  onChange,
  hint,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  hint?: string;
}) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <select
        id={id}
        className="select"
        value={value}
        aria-describedby={hint ? `${id}-hint` : undefined}
        onChange={(e) => onChange(e.target.value as T)}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      {hint && <small id={`${id}-hint`}>{hint}</small>}
    </div>
  );
}

export function CheckField({
  label,
  checked,
  onChange,
  hint,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  hint?: string;
}) {
  const id = useId();
  return (
    <div className="field check-field">
      <label htmlFor={id}>
        <input
          id={id}
          type="checkbox"
          checked={checked}
          aria-describedby={hint ? `${id}-hint` : undefined}
          onChange={(e) => onChange(e.target.checked)}
        />
        {label}
      </label>
      {hint && <small id={`${id}-hint`}>{hint}</small>}
    </div>
  );
}

/** An uploaded image: thumbnail, Upload / Replace and Remove. */
export function ImageField({
  owner,
  path,
  label,
  value,
  onChange,
  hint,
}: Owned & {
  label: string;
  value: string | null | undefined;
  onChange: (url: string | null) => void;
  hint?: string;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const { error } = useFieldError(owner, path);
  const shown = uploadError ?? error;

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
      <FieldError id={`${id}-err`} error={shown ?? undefined} />
    </div>
  );
}

/** Formatted text (the shared toolbar editor). */
export function RichField({
  owner,
  path,
  label,
  value,
  onChange,
  minHeight = 120,
}: Owned & {
  label: string;
  value: RichTextDoc | null | undefined;
  onChange: (doc: RichTextDoc) => void;
  minHeight?: number;
}) {
  const id = useId();
  const { error } = useFieldError(owner, path);
  // Tiptap needs at least one block; an empty document starts blank.
  const initial = value && value.content.length > 0 ? value : null;
  return (
    <div className="field">
      <span id={`${id}-label`}>{label}</span>
      <RichTextEditor
        label={label}
        value={initial}
        onChange={onChange}
        minHeight={minHeight}
      />
      <FieldError id={`${id}-err`} error={error} />
    </div>
  );
}

/** Up / down / remove buttons for one row of a list inside a section. */
export function RowControls({
  index,
  count,
  name,
  onMove,
  onRemove,
}: {
  index: number;
  count: number;
  /** What the row is, for the buttons' accessible names ("Question 2"). */
  name: string;
  onMove: (to: number) => void;
  onRemove: () => void;
}) {
  return (
    <div className="row-controls">
      <button
        type="button"
        className="icon-btn"
        aria-label={`Move ${name} up`}
        title="Move up"
        disabled={index === 0}
        onClick={() => onMove(index - 1)}
      >
        ↑
      </button>
      <button
        type="button"
        className="icon-btn"
        aria-label={`Move ${name} down`}
        title="Move down"
        disabled={index === count - 1}
        onClick={() => onMove(index + 1)}
      >
        ↓
      </button>
      <button
        type="button"
        className="icon-btn icon-btn-danger"
        aria-label={`Remove ${name}`}
        title="Remove"
        onClick={onRemove}
      >
        ✕
      </button>
    </div>
  );
}

/** A list with the item moved from one index to another. */
export function moveItem<T>(list: T[], from: number, to: number): T[] {
  if (to < 0 || to >= list.length) return list;
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item!);
  return next;
}
