'use client';

import { useState } from 'react';
import { bytes } from '@/lib/format';

/*
 * Options (Colour, Size, ...) and the variants they generate. Every
 * combination of option values is a row; unticking "Sell" leaves it out
 * (the API deletes it, or archives it if it was ever ordered).
 */

export type Asset = {
  id: string;
  variantId: string;
  filename: string;
  sizeBytes: number;
  downloadLimit: number;
};

export type OptionForm = {
  name: string;
  values: { value: string; swatch: string }[];
};

export type VariantForm = {
  id?: string;
  options: string[];
  enabled: boolean;
  sku: string;
  price: string;
  compareAtPrice: string;
  stock: string;
  weightGrams: string;
  assets: Asset[];
};

export const MAX_OPTIONS = 3;
export const MAX_VARIANTS = 100;

export const emptyVariant = (options: string[] = []): VariantForm => ({
  options,
  enabled: true,
  sku: '',
  price: '',
  compareAtPrice: '',
  stock: '',
  weightGrams: '',
  assets: [],
});

const key = (values: string[]) =>
  values.map((v) => v.trim().toLowerCase()).join('\u0000');

/** Options that have at least one value; the rest don't generate variants yet. */
export function usableOptions(options: OptionForm[]): OptionForm[] {
  return options.filter((o) => o.name.trim() && o.values.length > 0);
}

function combinations(options: OptionForm[]): string[][] {
  return usableOptions(options).reduce<string[][]>(
    (acc, o) => acc.flatMap((c) => o.values.map((v) => [...c, v.value])),
    [[]]
  );
}

/**
 * One row per combination, keeping the details of rows that already exist.
 * New combinations copy the first row's price and weight.
 */
export function syncVariants(
  options: OptionForm[],
  variants: VariantForm[],
  newEnabled = true
): VariantForm[] {
  const template = variants.find((v) => v.enabled) ?? variants[0];
  return combinations(options).map((values) => {
    const match = variants.find((v) => key(v.options) === key(values));
    if (match) return { ...match, options: values };
    return {
      ...emptyVariant(values),
      enabled: newEnabled,
      price: template?.price ?? '',
      compareAtPrice: template?.compareAtPrice ?? '',
      weightGrams: template?.weightGrams ?? '',
    };
  });
}

export const variantLabel = (v: VariantForm) =>
  v.options.length > 0 ? v.options.join(' / ') : 'Default';

const SIZE_PRESETS: Record<string, string[]> = {
  'UK 6–11 (men)': ['UK 6', 'UK 7', 'UK 8', 'UK 9', 'UK 10', 'UK 11'],
  'UK 3–8 (women)': ['UK 3', 'UK 4', 'UK 5', 'UK 6', 'UK 7', 'UK 8'],
  'UK 10C–2 (kids)': ['UK 10C', 'UK 11C', 'UK 12C', 'UK 13C', 'UK 1', 'UK 2'],
  'XS–XXL': ['XS', 'S', 'M', 'L', 'XL', 'XXL'],
};

const isColour = (name: string) => /colou?r|shade/i.test(name);

export function VariantsEditor({
  type,
  options,
  variants,
  onChange,
  assetRow,
}: {
  type: 'physical' | 'digital';
  options: OptionForm[];
  variants: VariantForm[];
  onChange: (options: OptionForm[], variants: VariantForm[]) => void;
  assetRow: (variant: VariantForm) => React.ReactNode;
}) {
  const [bulk, setBulk] = useState({
    price: '',
    compareAtPrice: '',
    stock: '',
    weightGrams: '',
  });
  const usable = usableOptions(options);
  const enabledCount = variants.filter((v) => v.enabled).length;

  const setOptions = (next: OptionForm[]) =>
    onChange(next, syncVariants(next, variants));
  const setVariant = (i: number, patch: Partial<VariantForm>) =>
    onChange(
      options,
      variants.map((v, j) => (j === i ? { ...v, ...patch } : v))
    );
  const setOption = (i: number, patch: Partial<OptionForm>) =>
    setOptions(options.map((o, j) => (j === i ? { ...o, ...patch } : o)));

  function addValues(i: number, raw: string[]) {
    const option = options[i]!;
    const have = new Set(option.values.map((v) => v.value.toLowerCase()));
    const added = raw
      .map((v) => v.trim())
      .filter(
        (v) => v && !have.has(v.toLowerCase()) && have.add(v.toLowerCase())
      )
      .map((value) => ({ value, swatch: '' }));
    if (added.length) setOption(i, { values: [...option.values, ...added] });
  }

  /** Rename a value everywhere it's used, so variants keep their stock and ids. */
  function renameValue(i: number, from: string) {
    const to = prompt(`Rename "${from}" to`, from)?.trim();
    if (!to || to === from) return;
    const nextOptions = options.map((o, j) =>
      j === i
        ? {
            ...o,
            values: o.values.map((v) =>
              v.value === from ? { ...v, value: to } : v
            ),
          }
        : o
    );
    const optionIndex = usable.indexOf(options[i]!);
    const nextVariants = variants.map((v) =>
      optionIndex >= 0 && v.options[optionIndex] === from
        ? {
            ...v,
            options: v.options.map((x, k) => (k === optionIndex ? to : x)),
          }
        : v
    );
    onChange(nextOptions, syncVariants(nextOptions, nextVariants));
  }

  function applyBulk() {
    onChange(
      options,
      variants.map((v) =>
        v.enabled
          ? {
              ...v,
              ...(bulk.price ? { price: bulk.price } : {}),
              ...(bulk.compareAtPrice
                ? { compareAtPrice: bulk.compareAtPrice }
                : {}),
              ...(bulk.stock ? { stock: bulk.stock } : {}),
              ...(bulk.weightGrams ? { weightGrams: bulk.weightGrams } : {}),
            }
          : v
      )
    );
  }

  function fillSkus() {
    const prefix = prompt('SKU prefix, e.g. KDM-STR')?.trim();
    if (!prefix) return;
    const part = (s: string) =>
      s
        .toUpperCase()
        .replace(/[^A-Z0-9]+/g, '')
        .slice(0, 8);
    onChange(
      options,
      variants.map((v) => ({
        ...v,
        sku: [prefix, ...v.options.map(part)].filter(Boolean).join('-'),
      }))
    );
  }

  const tooMany = variants.length > MAX_VARIANTS;
  const grid = usable.length === 2;

  return (
    <div className="card">
      <h2>Options and variants</h2>
      <p className="muted small">
        Add options such as Colour and Size; every combination becomes a variant
        with its own price and stock. Prices in rupees, including GST.{' '}
        {type === 'physical'
          ? 'Leave stock empty to stop tracking it.'
          : 'Downloads have unlimited stock unless you set a number.'}
      </p>

      {options.map((o, i) => (
        <div key={i} className="option-block">
          <div className="row">
            <input
              className="input"
              style={{ maxWidth: 200 }}
              placeholder="Option name, e.g. Colour"
              aria-label={`Option ${i + 1} name`}
              value={o.name}
              onChange={(e) => setOption(i, { name: e.target.value })}
            />
            <select
              className="select"
              style={{ maxWidth: 180 }}
              value=""
              aria-label="Quick add sizes"
              onChange={(e) => {
                if (e.target.value) addValues(i, SIZE_PRESETS[e.target.value]!);
              }}
            >
              <option value="">Quick add sizes…</option>
              {Object.keys(SIZE_PRESETS).map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="btn btn-secondary btn-small"
              onClick={() => setOptions(options.filter((_, j) => j !== i))}
            >
              Remove option
            </button>
          </div>
          <div className="chips">
            {o.values.map((v) => (
              <span key={v.value} className="chip">
                {(isColour(o.name) || v.swatch) && (
                  <input
                    type="color"
                    className="swatch-input"
                    value={v.swatch || '#cccccc'}
                    title={`Swatch for ${v.value}`}
                    onChange={(e) =>
                      setOption(i, {
                        values: o.values.map((x) =>
                          x.value === v.value
                            ? { ...x, swatch: e.target.value }
                            : x
                        ),
                      })
                    }
                  />
                )}
                <button
                  type="button"
                  className="chip-label"
                  title="Rename"
                  onClick={() => renameValue(i, v.value)}
                >
                  {v.value}
                </button>
                <button
                  type="button"
                  className="chip-x"
                  aria-label={`Remove ${v.value}`}
                  onClick={() =>
                    setOption(i, {
                      values: o.values.filter((x) => x.value !== v.value),
                    })
                  }
                >
                  ×
                </button>
              </span>
            ))}
            <input
              className="input chip-input"
              placeholder="Add value, press Enter"
              aria-label={`Add ${o.name || 'option'} value`}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ',') {
                  e.preventDefault();
                  const input = e.currentTarget;
                  addValues(i, input.value.split(','));
                  input.value = '';
                }
              }}
              onBlur={(e) => {
                if (e.currentTarget.value.trim()) {
                  addValues(i, e.currentTarget.value.split(','));
                  e.currentTarget.value = '';
                }
              }}
            />
          </div>
        </div>
      ))}
      {options.length < MAX_OPTIONS && (
        <button
          type="button"
          className="btn btn-secondary btn-small"
          onClick={() =>
            onChange([...options, { name: '', values: [] }], variants)
          }
        >
          Add option
        </button>
      )}

      {tooMany && (
        <div className="alert alert-error" style={{ marginTop: 12 }}>
          {variants.length} combinations: a product can have up to{' '}
          {MAX_VARIANTS}. Remove some values.
        </div>
      )}

      {usable.length > 0 && (
        <div className="bulk-row">
          <span className="small muted">Apply to all sold variants:</span>
          <input
            className="input"
            placeholder="Price ₹"
            aria-label="Price for all, ₹"
            inputMode="decimal"
            value={bulk.price}
            onChange={(e) => setBulk({ ...bulk, price: e.target.value })}
          />
          <input
            className="input"
            placeholder="Was ₹"
            aria-label="Was price for all, ₹"
            inputMode="decimal"
            value={bulk.compareAtPrice}
            onChange={(e) =>
              setBulk({ ...bulk, compareAtPrice: e.target.value })
            }
          />
          <input
            className="input"
            placeholder="Stock"
            aria-label="Stock for all"
            inputMode="numeric"
            value={bulk.stock}
            onChange={(e) => setBulk({ ...bulk, stock: e.target.value })}
          />
          {type === 'physical' && (
            <input
              className="input"
              placeholder="Weight g"
              aria-label="Weight for all, grams"
              inputMode="numeric"
              value={bulk.weightGrams}
              onChange={(e) =>
                setBulk({ ...bulk, weightGrams: e.target.value })
              }
            />
          )}
          <button
            type="button"
            className="btn btn-secondary btn-small"
            onClick={applyBulk}
          >
            Apply
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-small"
            onClick={fillSkus}
          >
            Fill SKUs
          </button>
        </div>
      )}

      {grid && (
        <div className="stock-grid-wrap">
          <h3 className="small">
            Stock by {usable[0]!.name.toLowerCase()} and{' '}
            {usable[1]!.name.toLowerCase()}
          </h3>
          <table className="stock-grid">
            <thead>
              <tr>
                <th />
                {usable[1]!.values.map((c) => (
                  <th key={c.value}>{c.value}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {usable[0]!.values.map((r) => (
                <tr key={r.value}>
                  <th>{r.value}</th>
                  {usable[1]!.values.map((c) => {
                    const i = variants.findIndex(
                      (v) => key(v.options) === key([r.value, c.value])
                    );
                    const v = variants[i];
                    return (
                      <td key={c.value}>
                        {v?.enabled ? (
                          <input
                            className="input"
                            inputMode="numeric"
                            aria-label={`Stock for ${r.value} / ${c.value}`}
                            value={v.stock}
                            onChange={(e) =>
                              setVariant(i, { stock: e.target.value })
                            }
                          />
                        ) : (
                          <span className="muted">–</span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="variant-table-wrap">
        <table className="table variant-table">
          <thead>
            <tr>
              {usable.length > 0 && <th>Variant</th>}
              {usable.length > 0 && <th>Sell</th>}
              <th>Price ₹</th>
              <th>Was ₹</th>
              <th>Stock</th>
              <th>SKU</th>
              {type === 'physical' && <th>Weight g</th>}
            </tr>
          </thead>
          <tbody>
            {variants.map((v, i) => (
              <VariantRow
                key={key(v.options) || 'default'}
                v={v}
                type={type}
                hasOptions={usable.length > 0}
                onChange={(patch) => setVariant(i, patch)}
                assets={type === 'digital' && v.enabled ? assetRow(v) : null}
              />
            ))}
          </tbody>
        </table>
      </div>
      {usable.length > 0 && (
        <p className="muted small">
          Selling {enabledCount} of {variants.length} combinations. Unticked
          ones that were ever ordered are archived, so past orders keep them.
        </p>
      )}
    </div>
  );
}

function VariantRow({
  v,
  type,
  hasOptions,
  onChange,
  assets,
}: {
  v: VariantForm;
  type: 'physical' | 'digital';
  hasOptions: boolean;
  onChange: (patch: Partial<VariantForm>) => void;
  assets: React.ReactNode;
}) {
  const off = !v.enabled;
  const label = (field: string) =>
    hasOptions ? `${field}, ${variantLabel(v)}` : field;
  return (
    <>
      <tr className={off ? 'variant-off' : undefined}>
        {hasOptions && <td>{variantLabel(v)}</td>}
        {hasOptions && (
          <td>
            <input
              type="checkbox"
              checked={v.enabled}
              aria-label={`Sell ${variantLabel(v)}`}
              onChange={(e) => onChange({ enabled: e.target.checked })}
            />
          </td>
        )}
        <td>
          <input
            className="input"
            required={!off}
            disabled={off}
            inputMode="decimal"
            value={v.price}
            aria-label={label('Price')}
            onChange={(e) => onChange({ price: e.target.value })}
          />
        </td>
        <td>
          <input
            className="input"
            disabled={off}
            inputMode="decimal"
            value={v.compareAtPrice}
            aria-label={label('Was price')}
            onChange={(e) => onChange({ compareAtPrice: e.target.value })}
          />
        </td>
        <td>
          <input
            className="input"
            disabled={off}
            inputMode="numeric"
            value={v.stock}
            aria-label={label('Stock')}
            onChange={(e) => onChange({ stock: e.target.value })}
          />
        </td>
        <td>
          <input
            className="input"
            disabled={off}
            value={v.sku}
            aria-label={label('SKU')}
            onChange={(e) => onChange({ sku: e.target.value })}
          />
        </td>
        {type === 'physical' && (
          <td>
            <input
              className="input"
              disabled={off}
              inputMode="numeric"
              value={v.weightGrams}
              aria-label={label('Weight in grams')}
              onChange={(e) => onChange({ weightGrams: e.target.value })}
            />
          </td>
        )}
      </tr>
      {assets && (
        <tr>
          <td colSpan={hasOptions ? 6 : 4}>{assets}</td>
        </tr>
      )}
    </>
  );
}

export function AssetRow({
  variant,
  busy,
  onUpload,
  onRemove,
}: {
  variant: VariantForm;
  busy: boolean;
  onUpload: (file: File | undefined, limit: string) => void;
  onRemove: (assetId: string) => void;
}) {
  const [limit, setLimit] = useState('5');
  if (!variant.id)
    return (
      <p className="muted small">
        Save the product, then attach the download file here.
      </p>
    );
  return (
    <div>
      {variant.assets.map((a) => (
        <div key={a.id} className="row small" style={{ marginBottom: 4 }}>
          <span>📄 {a.filename}</span>
          <span className="muted">
            {bytes(a.sizeBytes)} · {a.downloadLimit} downloads per purchase
          </span>
          <button
            type="button"
            className="btn btn-secondary btn-small"
            onClick={() => onRemove(a.id)}
          >
            Delete
          </button>
        </div>
      ))}
      <div className="row small">
        <input
          type="file"
          aria-label={`Download file for ${variantLabel(variant)}`}
          disabled={busy}
          onChange={(e) => onUpload(e.target.files?.[0], limit)}
        />
        <label className="row">
          Downloads allowed
          <input
            className="input"
            style={{ width: 70 }}
            value={limit}
            onChange={(e) => setLimit(e.target.value)}
            inputMode="numeric"
          />
        </label>
      </div>
    </div>
  );
}
