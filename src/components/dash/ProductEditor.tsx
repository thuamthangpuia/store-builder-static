'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api';
import { paiseToRupees, rupeesToPaise } from '@/lib/format';
import { imageAt } from '@/lib/images';
import type { ReturnPolicy, StoreReturnSettings } from '@/lib/policies';
import { ReturnPolicyField } from './ReturnPolicyFields';
import { storeUrl, useSession } from './session';
import {
  Notice,
  PageHeader,
  PageSkeleton,
  StatusBadge,
  useAction,
  useApi,
  useConfirm,
  useToast,
} from './ui';
import {
  AssetRow,
  emptyVariant,
  MAX_VARIANTS,
  usableOptions,
  VariantsEditor,
  type Asset,
  type OptionForm,
  type VariantForm,
} from './VariantsEditor';

type ApiProduct = {
  id: string;
  title: string;
  slug: string;
  description: string;
  type: 'physical' | 'digital';
  categoryId: string | null;
  hsnCode: string | null;
  gstRateBps: number;
  status: 'draft' | 'active' | 'archived';
  featured: boolean;
  codAvailable: boolean;
  returnPolicy: ReturnPolicy | null;
  options: {
    name: string;
    values: { value: string; swatch?: string | null }[];
  }[];
  variants: {
    id: string;
    options: string[];
    sku: string | null;
    price: number;
    compareAtPrice: number | null;
    stock: number | null;
    weightGrams: number | null;
    assets: Asset[];
  }[];
  images: { url: string; alt: string; optionValue: string | null }[];
};

type ImageForm = { url: string; alt: string; optionValue: string };

type Form = {
  title: string;
  slug: string;
  description: string;
  type: 'physical' | 'digital';
  categoryId: string;
  hsnCode: string;
  gstRateBps: number;
  status: 'draft' | 'active' | 'archived';
  featured: boolean;
  codAvailable: boolean;
  /** null: use the store's policy. */
  returnPolicy: ReturnPolicy | null;
  options: OptionForm[];
  variants: VariantForm[];
  images: ImageForm[];
};

const GST_RATES = [0, 500, 1200, 1800, 2800];

const blank: Form = {
  title: '',
  slug: '',
  description: '',
  type: 'physical',
  categoryId: '',
  hsnCode: '',
  gstRateBps: 1800,
  status: 'draft',
  featured: false,
  codAvailable: true,
  returnPolicy: null,
  options: [],
  variants: [emptyVariant()],
  images: [],
};

function fromApi(p: ApiProduct): Form {
  return {
    title: p.title,
    slug: p.slug,
    description: p.description,
    type: p.type,
    categoryId: p.categoryId ?? '',
    hsnCode: p.hsnCode ?? '',
    gstRateBps: p.gstRateBps,
    status: p.status,
    featured: p.featured,
    codAvailable: p.codAvailable,
    returnPolicy: p.returnPolicy,
    options: p.options.map((o) => ({
      name: o.name,
      values: o.values.map((v) => ({ value: v.value, swatch: v.swatch ?? '' })),
    })),
    images: p.images.map((i) => ({
      url: i.url,
      alt: i.alt,
      optionValue: i.optionValue ?? '',
    })),
    variants: withMissingCombinations(
      p.options,
      p.variants.map((v) => ({
        id: v.id,
        options: v.options,
        enabled: true,
        sku: v.sku ?? '',
        price: paiseToRupees(v.price),
        compareAtPrice: paiseToRupees(v.compareAtPrice),
        stock: v.stock === null ? '' : String(v.stock),
        weightGrams: v.weightGrams === null ? '' : String(v.weightGrams),
        assets: v.assets,
      }))
    ),
  };
}

/** Saved products only list the variants on sale; show the rest unticked. */
function withMissingCombinations(
  options: ApiProduct['options'],
  variants: VariantForm[]
): VariantForm[] {
  if (options.length === 0) return variants;
  const combos = options.reduce<string[][]>(
    (acc, o) => acc.flatMap((c) => o.values.map((v) => [...c, v.value])),
    [[]]
  );
  if (combos.length > MAX_VARIANTS) return variants;
  const k = (vals: string[]) => vals.map((v) => v.toLowerCase()).join('\u0000');
  const template = variants[0];
  return combos.map(
    (values) =>
      variants.find((v) => k(v.options) === k(values)) ?? {
        ...emptyVariant(values),
        enabled: false,
        price: template?.price ?? '',
        weightGrams: template?.weightGrams ?? '',
      }
  );
}

export function ProductEditor({ id }: { id?: string }) {
  const router = useRouter();
  const { store } = useSession();
  const [form, setForm] = useState<Form>(blank);
  const [loaded, setLoaded] = useState(!id);
  const [loadError, setLoadError] = useState<string | null>(null);
  const toast = useToast();
  const confirm = useConfirm();
  const categories = useApi<{ items: { id: string; name: string }[] }>(
    '/admin/categories'
  );
  const settings = useApi<{
    returns: StoreReturnSettings;
    cod: { enabled: boolean };
  }>('/admin/settings');
  const save = useAction();
  const upload = useAction();
  const imageInput = useRef<HTMLInputElement>(null);

  async function load() {
    if (!id) return;
    const p = await api<ApiProduct>(`/admin/products/${id}`);
    setForm(fromApi(p));
    setLoaded(true);
  }

  useEffect(() => {
    load().catch((err) => setLoadError(String(err.message ?? err)));
  }, [id]);

  const set = <K extends keyof Form>(key: K, value: Form[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const usable = usableOptions(form.options);
  // Saved variants a shopper could buy that have no download attached.
  const missingFiles =
    form.type === 'digital'
      ? (usable.length
          ? form.variants.filter((v) => v.enabled)
          : form.variants.slice(0, 1)
        ).filter((v) => v.id && v.assets.length === 0).length
      : 0;
  const colourOption = usable.find((o) => /colou?r|shade/i.test(o.name));
  const imageTagOption = colourOption ?? (usable.length > 0 ? usable[0] : null);

  function payload() {
    const num = (s: string) => (s.trim() === '' ? null : Number(s));
    const tagValues = new Set(imageTagOption?.values.map((v) => v.value));
    const variants = usable.length
      ? form.variants.filter((v) => v.enabled)
      : form.variants.slice(0, 1);
    return {
      title: form.title,
      slug: form.slug || undefined,
      description: form.description,
      type: form.type,
      categoryId: form.categoryId || null,
      hsnCode: form.hsnCode || null,
      gstRateBps: form.gstRateBps,
      status: form.status,
      featured: form.featured,
      codAvailable: form.type === 'physical' && form.codAvailable,
      returnPolicy: form.type === 'physical' ? form.returnPolicy : null,
      options: usable.map((o) => ({
        name: o.name.trim(),
        values: o.values.map((v) =>
          v.swatch ? { value: v.value, swatch: v.swatch } : { value: v.value }
        ),
      })),
      images: form.images.map((i) => ({
        url: i.url,
        alt: i.alt,
        optionValue:
          i.optionValue && tagValues.has(i.optionValue) ? i.optionValue : null,
      })),
      variants: variants.map((v) => ({
        id: v.id,
        options: usable.length ? v.options : [],
        sku: v.sku || null,
        price: rupeesToPaise(v.price),
        compareAtPrice: v.compareAtPrice
          ? rupeesToPaise(v.compareAtPrice)
          : null,
        stock: num(v.stock),
        weightGrams: form.type === 'physical' ? num(v.weightGrams) : null,
      })),
    };
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (usable.length && !form.variants.some((v) => v.enabled)) {
      toast('Tick at least one variant to sell.', 'error');
      return;
    }
    await save.run(async () => {
      if (id) {
        const p = await api<ApiProduct>(`/admin/products/${id}`, {
          method: 'PUT',
          body: payload(),
        });
        setForm(fromApi(p));
      } else {
        const p = await api<ApiProduct>('/admin/products', { body: payload() });
        router.replace(`/dashboard/products/edit/?id=${p.id}`);
      }
    }, 'Saved.');
  }

  async function archive() {
    if (
      !id ||
      !(await confirm({
        title: 'Archive this product?',
        body: 'It disappears from the store, but past orders keep it.',
        confirm: 'Archive',
        danger: true,
      }))
    )
      return;
    await save.run(async () => {
      await api(`/admin/products/${id}`, { method: 'DELETE' });
      router.push('/dashboard/products');
    });
  }

  async function addImages(files: FileList | null) {
    if (!files) return;
    await upload.run(async () => {
      for (const file of Array.from(files)) {
        const fd = new FormData();
        fd.append('file', file);
        const { url } = await api<{ url: string }>('/admin/uploads/images', {
          form: fd,
        });
        setForm((f) => ({
          ...f,
          images: [...f.images, { url, alt: f.title, optionValue: '' }],
        }));
      }
    });
    if (imageInput.current) imageInput.current.value = '';
  }

  async function addAsset(
    variantId: string,
    file: File | undefined,
    limit: string
  ) {
    if (!file) return;
    await upload.run(async () => {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('downloadLimit', limit || '5');
      await api(`/admin/variants/${variantId}/assets`, { form: fd });
      await load();
    }, 'File uploaded.');
  }

  async function removeAsset(assetId: string) {
    if (
      !(await confirm({
        title: 'Delete this file?',
        body: 'Shoppers who bought it can no longer download it.',
        confirm: 'Delete file',
        danger: true,
      }))
    )
      return;
    await upload.run(async () => {
      await api(`/admin/assets/${assetId}`, { method: 'DELETE' });
      await load();
    });
  }

  if (!loaded)
    return loadError ? (
      <Notice error={loadError} />
    ) : (
      <PageSkeleton cards={3} />
    );

  const storeReturns = settings.data?.returns;

  return (
    <form onSubmit={submit}>
      <PageHeader
        back={{ href: '/dashboard/products', label: 'Products' }}
        title={id ? form.title || 'Untitled' : 'New product'}
        badges={id && <StatusBadge status={form.status} />}
      >
        {id && form.status === 'active' && store && (
          <a
            className="btn btn-secondary"
            href={storeUrl(`/product/?slug=${form.slug}`)}
            target="_blank"
            rel="noreferrer"
          >
            View ↗
          </a>
        )}
        <button className="btn" disabled={save.busy}>
          {save.busy ? 'Saving…' : 'Save'}
        </button>
      </PageHeader>

      <div className="detail-grid">
        <div>
          <div className="card">
            <label className="field">
              <span>Title</span>
              <input
                className="input"
                required
                value={form.title}
                onChange={(e) => set('title', e.target.value)}
              />
            </label>
            <label className="field">
              <span>Description</span>
              <textarea
                className="textarea"
                rows={6}
                value={form.description}
                onChange={(e) => set('description', e.target.value)}
              />
            </label>
            <label className="field">
              <span>URL</span>
              <input
                className="input"
                value={form.slug}
                placeholder="made from the title"
                onChange={(e) => set('slug', e.target.value.toLowerCase())}
              />
            </label>
          </div>

          <div className="card">
            <h2>Images</h2>
            {imageTagOption && (
              <p className="muted small">
                Tag images with a {imageTagOption.name.toLowerCase()} so the
                store shows the right photos when a shopper picks one. Untagged
                images show for every {imageTagOption.name.toLowerCase()}.
              </p>
            )}
            <div className="image-strip">
              {form.images.map((img, i) => (
                <figure key={img.url}>
                  <img src={imageAt(img.url, 160)} alt={img.alt} />
                  <button
                    type="button"
                    className="btn btn-secondary btn-small"
                    style={{ background: '#fff' }}
                    onClick={() =>
                      set(
                        'images',
                        form.images.filter((_, j) => j !== i)
                      )
                    }
                    aria-label="Remove image"
                  >
                    ×
                  </button>
                  {imageTagOption && (
                    <select
                      className="select image-tag"
                      aria-label={`${imageTagOption.name} for image ${i + 1}`}
                      value={img.optionValue}
                      onChange={(e) =>
                        set(
                          'images',
                          form.images.map((x, j) =>
                            j === i ? { ...x, optionValue: e.target.value } : x
                          )
                        )
                      }
                    >
                      <option value="">All</option>
                      {imageTagOption.values.map((v) => (
                        <option key={v.value} value={v.value}>
                          {v.value}
                        </option>
                      ))}
                    </select>
                  )}
                </figure>
              ))}
            </div>
            <div className="row" style={{ marginTop: 12 }}>
              <input
                ref={imageInput}
                type="file"
                aria-label="Add images"
                accept="image/jpeg,image/png,image/webp,image/gif"
                multiple
                onChange={(e) => addImages(e.target.files)}
                disabled={upload.busy}
              />
              <span className="muted small">
                JPEG, PNG, WebP or GIF up to 5 MB. Save the product after adding
                images.
              </span>
            </div>
          </div>

          <VariantsEditor
            type={form.type}
            options={form.options}
            variants={form.variants}
            onChange={(options, variants) =>
              setForm((f) => ({ ...f, options, variants }))
            }
            assetRow={(v) => (
              <AssetRow
                variant={v}
                busy={upload.busy}
                onUpload={(file, limit) => v.id && addAsset(v.id, file, limit)}
                onRemove={removeAsset}
              />
            )}
          />
        </div>

        <div>
          <div className="card">
            <label className="field">
              <span>Status</span>
              <select
                className="select"
                value={form.status}
                onChange={(e) =>
                  set('status', e.target.value as Form['status'])
                }
              >
                <option value="draft">Draft (hidden)</option>
                <option value="active">Active (for sale)</option>
                <option value="archived">Archived</option>
              </select>
            </label>
            <label className="row small" style={{ marginBottom: 14 }}>
              <input
                type="checkbox"
                checked={form.featured}
                onChange={(e) => set('featured', e.target.checked)}
              />
              Feature on the home page
            </label>
            <label className="field">
              <span>Type</span>
              <select
                className="select"
                value={form.type}
                disabled={Boolean(id)}
                onChange={(e) => set('type', e.target.value as Form['type'])}
              >
                <option value="physical">Physical (shipped)</option>
                <option value="digital">Digital (download)</option>
              </select>
              {id && <small>Type can&apos;t change after creation.</small>}
            </label>
            <label className="field">
              <span>Category</span>
              <select
                className="select"
                value={form.categoryId}
                onChange={(e) => set('categoryId', e.target.value)}
              >
                <option value="">None</option>
                {categories.data?.items.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {form.type === 'physical' && (
            <div className="card">
              <h2>Payment and returns</h2>
              <label className="row small" style={{ marginBottom: 6 }}>
                <input
                  type="checkbox"
                  checked={form.codAvailable}
                  onChange={(e) => set('codAvailable', e.target.checked)}
                />
                Allow cash on delivery
              </label>
              <p className="muted small" style={{ marginTop: 0 }}>
                {settings.data && !settings.data.cod.enabled
                  ? 'COD is off for the whole store. Turn it on in Settings.'
                  : 'Untick for items you only sell prepaid.'}
              </p>
              <ReturnPolicyField
                value={form.returnPolicy}
                storeDefault={storeReturns ?? null}
                onChange={(p) => set('returnPolicy', p)}
              />
            </div>
          )}
          {form.type === 'digital' && (
            <div className="card">
              <h2>Download file</h2>
              {!id ? (
                <p className="small" style={{ marginTop: 0 }}>
                  Save the product first. Then upload the file in each variant
                  row under <strong>Variants</strong>.
                </p>
              ) : missingFiles > 0 ? (
                <div className="alert alert-error small">
                  {missingFiles === 1
                    ? 'A variant has no file.'
                    : `${missingFiles} variants have no file.`}{' '}
                  Shoppers can buy it but would get nothing to download. Upload
                  one under <strong>Variants</strong>.
                </div>
              ) : (
                <p className="muted small" style={{ marginTop: 0 }}>
                  Every variant has a file.
                </p>
              )}
              <p className="muted small" style={{ margin: 0 }}>
                After payment, the shopper gets the file on their order page
                (linked from the confirmation email) for 30 days, up to the
                download limit you set. Downloads are prepaid only. Shoppers can
                ask for a refund until they first download the file.
              </p>
            </div>
          )}

          <div className="card">
            <h2>Tax</h2>
            <label className="field">
              <span>GST rate</span>
              <select
                className="select"
                value={form.gstRateBps}
                onChange={(e) => set('gstRateBps', Number(e.target.value))}
              >
                {GST_RATES.map((r) => (
                  <option key={r} value={r}>
                    {r / 100}%
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>HSN / SAC code</span>
              <input
                className="input"
                inputMode="numeric"
                value={form.hsnCode}
                onChange={(e) => set('hsnCode', e.target.value)}
              />
              <small>Printed on invoices. Ask your CA if unsure.</small>
            </label>
          </div>
          {id && form.status !== 'archived' && (
            <button
              type="button"
              className="btn btn-danger btn-block"
              onClick={archive}
            >
              Archive product
            </button>
          )}
        </div>
      </div>
    </form>
  );
}
