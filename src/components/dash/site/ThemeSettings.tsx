'use client';

import { useId } from 'react';
import { contrastRatio, TEXT_ON } from '@/lib/contrast';
import type { SiteTheme } from '@/lib/types';
import {
  FieldError,
  ImageField,
  SelectField,
  TextField,
  useFieldError,
} from './fields';

const COLOR_LABELS: Record<keyof SiteTheme['colors'], string> = {
  primary: 'Accent (buttons, links)',
  background: 'Background',
  surface: 'Panels and tiles',
  text: 'Text',
  muted: 'Secondary text',
};

const PRESETS: { name: string; colors: SiteTheme['colors'] }[] = [
  {
    name: 'Clean',
    colors: {
      primary: '#2f5bea',
      background: '#ffffff',
      surface: '#f5f6f8',
      text: '#16181d',
      muted: '#5f6673',
    },
  },
  {
    name: 'Earthy',
    colors: {
      primary: '#b4532a',
      background: '#fbf8f3',
      surface: '#f1ebe1',
      text: '#2b211a',
      muted: '#6f5f52',
    },
  },
  {
    name: 'Night',
    colors: {
      primary: '#7c3aed',
      background: '#0f1016',
      surface: '#1a1b24',
      text: '#f2f2f7',
      muted: '#a1a1b5',
    },
  },
  {
    name: 'Forest',
    colors: {
      primary: '#15803d',
      background: '#f7faf7',
      surface: '#e8f0e9',
      text: '#14231a',
      muted: '#5b6e61',
    },
  },
];

function ColorField({
  name,
  value,
  onChange,
}: {
  name: keyof SiteTheme['colors'];
  value: string;
  onChange: (v: string) => void;
}) {
  const id = useId();
  const { error, onBlur } = useFieldError('theme', ['colors', name]);
  const valid = /^#[0-9a-fA-F]{6}$/.test(value);
  // Buttons use black or white text on the accent; warn (don't block) when neither reads well.
  const best =
    name === 'primary' && valid
      ? Math.max(...TEXT_ON.map((c) => contrastRatio(value, c)))
      : 21;
  const lowContrast = best < 4.5;
  const describedBy =
    [error ? `${id}-err` : '', lowContrast ? `${id}-warn` : '']
      .filter(Boolean)
      .join(' ') || undefined;
  return (
    <div className="field">
      <label htmlFor={id}>{COLOR_LABELS[name]}</label>
      <span className="color-input">
        <input
          type="color"
          aria-label={`${COLOR_LABELS[name]} colour picker`}
          value={valid ? value : '#000000'}
          onChange={(e) => onChange(e.target.value)}
        />
        <input
          id={id}
          className="input input-narrow"
          value={value}
          maxLength={7}
          onBlur={onBlur}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          onChange={(e) => onChange(e.target.value.trim())}
        />
      </span>
      {lowContrast && (
        <small id={`${id}-warn`} className="field-warn">
          Button text on this colour is hard to read ({best.toFixed(1)}:1; aim
          for at least 4.5:1). Try a darker or lighter shade.
        </small>
      )}
      <FieldError id={`${id}-err`} error={error} />
    </div>
  );
}

export function ThemeSettings({
  theme,
  onChange,
}: {
  theme: SiteTheme;
  onChange: (theme: SiteTheme) => void;
}) {
  const set = (patch: Partial<SiteTheme>) => onChange({ ...theme, ...patch });
  return (
    <>
      <h3 className="settings-sub">Colours</h3>
      <div className="row preset-row" role="group" aria-label="Colour presets">
        {PRESETS.map((p) => (
          <button
            key={p.name}
            type="button"
            className="btn btn-secondary btn-small"
            onClick={() => set({ colors: p.colors })}
          >
            <span
              className="swatch-dot"
              style={{ background: p.colors.primary }}
              aria-hidden="true"
            />
            {p.name}
          </button>
        ))}
      </div>
      {(Object.keys(COLOR_LABELS) as (keyof SiteTheme['colors'])[]).map((k) => (
        <ColorField
          key={k}
          name={k}
          value={theme.colors[k]}
          onChange={(v) => set({ colors: { ...theme.colors, [k]: v } })}
        />
      ))}
      <h3 className="settings-sub">Style</h3>
      <SelectField
        label="Font"
        value={theme.font}
        options={[
          { value: 'system', label: 'Modern sans' },
          { value: 'serif', label: 'Classic serif' },
          { value: 'rounded', label: 'Rounded' },
          { value: 'mono', label: 'Monospace' },
        ]}
        onChange={(font) => set({ font })}
      />
      <SelectField
        label="Corners"
        value={theme.radius}
        options={[
          { value: 'none', label: 'Square' },
          { value: 'small', label: 'Slightly rounded' },
          { value: 'large', label: 'Rounded' },
        ]}
        onChange={(radius) => set({ radius })}
      />
      <ImageField
        owner="theme"
        path={['logoUrl']}
        label="Logo"
        value={theme.logoUrl || null}
        hint="Without a logo, your store name is shown."
        onChange={(url) => set({ logoUrl: url ?? '' })}
      />
      <TextField
        owner="theme"
        path={['announcement']}
        label="Announcement bar"
        hint="A line across the top of every page, e.g. “Free shipping over ₹999”. Leave empty to hide it."
        value={theme.announcement ?? ''}
        maxLength={160}
        onChange={(announcement) => set({ announcement })}
      />
    </>
  );
}
