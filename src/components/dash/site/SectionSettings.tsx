'use client';

import { useId } from 'react';
import type {
  Section,
  SectionLink,
  SectionOf,
  SectionSettings as Settings,
  SectionType,
} from '@/lib/sections';
import { keyOf, newKey, SECTION_INFO } from '@/lib/site-editor';
import type { RichTextDoc } from '@/lib/rich-text';
import {
  CheckField,
  FieldError,
  ImageField,
  LinkFields,
  moveItem,
  RichField,
  RowControls,
  SelectField,
  TextField,
  useFieldError,
} from './fields';
import { useConfirm } from '../ui';

export type Category = { id: string; name: string };

type Props<T extends SectionType> = {
  section: SectionOf<T>;
  onChange: (settings: Settings[T]) => void;
  categories: Category[] | null;
};

const doc = (text: string): RichTextDoc => ({
  type: 'doc',
  content: text
    ? [{ type: 'paragraph', content: [{ type: 'text', text }] }]
    : [],
});

/** The settings form for one section. */
export function SectionSettings({
  section,
  onChange,
  categories,
}: {
  section: Section;
  onChange: (settings: Section['settings']) => void;
  categories: Category[] | null;
}) {
  switch (section.type) {
    case 'hero':
      return (
        <HeroSettings
          section={section}
          onChange={onChange}
          categories={categories}
        />
      );
    case 'rich_text':
      return (
        <RichTextSettings
          section={section}
          onChange={onChange}
          categories={categories}
        />
      );
    case 'image_with_text':
      return (
        <ImageWithTextSettings
          section={section}
          onChange={onChange}
          categories={categories}
        />
      );
    case 'product_grid':
      return (
        <ProductGridSettings
          section={section}
          onChange={onChange}
          categories={categories}
        />
      );
    case 'category_list':
      return (
        <CategoryListSettings
          section={section}
          onChange={onChange}
          categories={categories}
        />
      );
    case 'faq':
      return (
        <FaqSettings
          section={section}
          onChange={onChange}
          categories={categories}
        />
      );
    case 'testimonials':
      return (
        <TestimonialsSettings
          section={section}
          onChange={onChange}
          categories={categories}
        />
      );
    case 'header':
      return (
        <HeaderSettings
          section={section}
          onChange={onChange}
          categories={categories}
        />
      );
    case 'footer':
      return (
        <FooterSettings
          section={section}
          onChange={onChange}
          categories={categories}
        />
      );
    case 'product_details':
    case 'product_listing':
    case 'page_content':
      return (
        <p className="muted small">
          {SECTION_INFO[section.type].description} It has no settings here, and
          it can&apos;t be removed or duplicated. Add sections above or below
          it.
        </p>
      );
  }
}

/** An optional button: a checkbox, then its text and link. */
function ButtonFields({
  owner,
  value,
  onChange,
  fallback,
}: {
  owner: string;
  value: SectionLink | null | undefined;
  onChange: (v: SectionLink | null) => void;
  fallback: SectionLink;
}) {
  return (
    <>
      <CheckField
        label="Show a button"
        checked={!!value}
        onChange={(on) => onChange(on ? fallback : null)}
      />
      {value && (
        <LinkFields
          owner={owner}
          path={['button']}
          value={value}
          onChange={onChange}
          labelText="Button text"
          hrefText="Button link"
        />
      )}
    </>
  );
}

function HeroSettings({ section, onChange }: Props<'hero'>) {
  const s = section.settings;
  const set = (patch: Partial<Settings['hero']>) =>
    onChange({ ...s, ...patch });
  const id = section.id;
  return (
    <>
      <TextField
        owner={id}
        path={['heading']}
        label="Heading"
        value={s.heading}
        maxLength={120}
        onChange={(heading) => set({ heading })}
      />
      <RichField
        owner={id}
        path={['text']}
        label="Text"
        value={s.text}
        onChange={(text) => set({ text })}
        minHeight={90}
      />
      <ButtonFields
        owner={id}
        value={s.button}
        onChange={(button) => set({ button })}
        fallback={{ label: 'Shop now', href: '/products' }}
      />
      <ImageField
        owner={id}
        path={['imageUrl']}
        label="Background image"
        value={s.imageUrl}
        onChange={(imageUrl) => set({ imageUrl })}
        hint="Wide photos work best. Text is shown over a dark tint so it stays readable."
      />
      <SelectField
        label="Text alignment"
        value={s.align}
        options={[
          { value: 'left', label: 'Left' },
          { value: 'center', label: 'Centre' },
        ]}
        onChange={(align) => set({ align })}
      />
    </>
  );
}

function RichTextSettings({ section, onChange }: Props<'rich_text'>) {
  const s = section.settings;
  const id = section.id;
  return (
    <>
      <TextField
        owner={id}
        path={['heading']}
        label="Heading (optional)"
        value={s.heading ?? ''}
        maxLength={120}
        onChange={(heading) => {
          const { heading: _old, ...rest } = s;
          onChange(heading === '' ? rest : { ...rest, heading });
        }}
      />
      <RichField
        owner={id}
        path={['content']}
        label="Text"
        value={s.content}
        onChange={(content) => onChange({ ...s, content })}
        minHeight={180}
      />
    </>
  );
}

function ImageWithTextSettings({
  section,
  onChange,
}: Props<'image_with_text'>) {
  const s = section.settings;
  const set = (patch: Partial<Settings['image_with_text']>) =>
    onChange({ ...s, ...patch });
  const id = section.id;
  return (
    <>
      <ImageField
        owner={id}
        path={['imageUrl']}
        label="Image"
        value={s.imageUrl}
        onChange={(imageUrl) => set({ imageUrl })}
      />
      <TextField
        owner={id}
        path={['imageAlt']}
        label="Image description"
        hint="For people who can’t see the image. Leave empty if it’s only decoration."
        value={s.imageAlt}
        maxLength={200}
        onChange={(imageAlt) => set({ imageAlt })}
      />
      <SelectField
        label="Image position"
        value={s.imagePosition}
        options={[
          { value: 'left', label: 'Image on the left' },
          { value: 'right', label: 'Image on the right' },
        ]}
        hint="On phones the image is always shown first."
        onChange={(imagePosition) => set({ imagePosition })}
      />
      <RichField
        owner={id}
        path={['content']}
        label="Text"
        value={s.content}
        onChange={(content) => set({ content })}
      />
      <ButtonFields
        owner={id}
        value={s.button}
        onChange={(button) => set({ button })}
        fallback={{ label: 'Learn more', href: '/products' }}
      />
    </>
  );
}

function ProductGridSettings({
  section,
  onChange,
  categories,
}: Props<'product_grid'>) {
  const s = section.settings;
  const set = (patch: Partial<Settings['product_grid']>) =>
    onChange({ ...s, ...patch });
  const id = section.id;
  const limitId = useId();
  const catId = useId();
  return (
    <>
      <TextField
        owner={id}
        path={['title']}
        label="Title"
        value={s.title}
        maxLength={120}
        onChange={(title) => set({ title })}
      />
      <SelectField
        label="Products to show"
        value={s.source}
        options={[
          { value: 'newest', label: 'Newest products' },
          { value: 'featured', label: 'Featured products' },
          { value: 'category', label: 'Products in a category' },
        ]}
        hint={
          s.source === 'featured'
            ? 'Mark products as featured on their product page.'
            : undefined
        }
        onChange={(source) => {
          const next = { ...s, source };
          if (source !== 'category') delete next.categoryId;
          onChange(next);
        }}
      />
      {s.source === 'category' && (
        <CategorySelect
          id={catId}
          owner={id}
          value={s.categoryId ?? ''}
          categories={categories}
          onChange={(categoryId) => set({ categoryId: categoryId || null })}
        />
      )}
      <div className="field">
        <label htmlFor={limitId}>How many (1–24)</label>
        <input
          id={limitId}
          className="input input-narrow"
          type="number"
          min={1}
          max={24}
          value={s.limit}
          onChange={(e) => {
            const n = Math.round(Number(e.target.value));
            if (Number.isFinite(n))
              set({ limit: Math.min(24, Math.max(1, n)) });
          }}
        />
      </div>
    </>
  );
}

function CategorySelect({
  id,
  owner,
  value,
  categories,
  onChange,
}: {
  id: string;
  owner: string;
  value: string;
  categories: Category[] | null;
  onChange: (v: string) => void;
}) {
  const { error, onBlur } = useFieldError(owner, ['categoryId']);
  return (
    <div className="field">
      <label htmlFor={id}>Category</label>
      <select
        id={id}
        className="select"
        value={value}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-err` : undefined}
        onBlur={onBlur}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">
          {categories === null ? 'Loading categories…' : 'Choose a category'}
        </option>
        {(categories ?? []).map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </select>
      {categories?.length === 0 && (
        <small>You have no categories yet. Add them under Categories.</small>
      )}
      <FieldError id={`${id}-err`} error={error} />
    </div>
  );
}

function CategoryListSettings({
  section,
  onChange,
  categories,
}: Props<'category_list'>) {
  const s = section.settings;
  const id = section.id;
  const groupId = useId();
  const all = s.categoryIds.length === 0;
  const list = categories ?? [];
  // Keep the merchant's chosen order; new picks go to the end.
  const toggle = (catId: string, on: boolean) =>
    onChange({
      ...s,
      categoryIds: on
        ? [...s.categoryIds, catId]
        : s.categoryIds.filter((c) => c !== catId),
    });
  return (
    <>
      <TextField
        owner={id}
        path={['title']}
        label="Title"
        value={s.title}
        maxLength={120}
        onChange={(title) => onChange({ ...s, title })}
      />
      <fieldset className="field fieldset">
        <legend id={groupId}>Categories</legend>
        <label className="check-row">
          <input
            type="radio"
            name={`${groupId}-mode`}
            checked={all}
            onChange={() => onChange({ ...s, categoryIds: [] })}
          />
          All categories, in your store’s order
        </label>
        <label className="check-row">
          <input
            type="radio"
            name={`${groupId}-mode`}
            checked={!all}
            disabled={list.length === 0}
            onChange={() =>
              list[0] && onChange({ ...s, categoryIds: [list[0].id] })
            }
          />
          Only the ones I pick
        </label>
        {!all && (
          <div className="check-list" role="group" aria-labelledby={groupId}>
            {list.map((c) => (
              <label key={c.id} className="check-row">
                <input
                  type="checkbox"
                  checked={s.categoryIds.includes(c.id)}
                  disabled={
                    s.categoryIds.length === 1 && s.categoryIds[0] === c.id
                  }
                  onChange={(e) => toggle(c.id, e.target.checked)}
                />
                {c.name}
              </label>
            ))}
            <small className="muted">
              Shown in the order you tick them. Untick all but one to start
              over.
            </small>
          </div>
        )}
        {categories === null && (
          <small className="muted">Loading categories…</small>
        )}
      </fieldset>
    </>
  );
}

function FaqSettings({ section, onChange }: Props<'faq'>) {
  const s = section.settings;
  const id = section.id;
  type Item = Settings['faq']['items'][number];
  const setItems = (items: Item[]) => onChange({ ...s, items });
  const setItem = (i: number, patch: Partial<Item>) =>
    setItems(s.items.map((it, j) => (j === i ? { ...it, ...patch } : it)));
  return (
    <>
      <TextField
        owner={id}
        path={['title']}
        label="Title"
        value={s.title}
        maxLength={120}
        onChange={(title) => onChange({ ...s, title })}
      />
      <h3 className="settings-sub">Questions ({s.items.length} of 30)</h3>
      {s.items.length === 0 && <p className="muted small">No questions yet.</p>}
      <ol className="item-list">
        {s.items.map((item, i) => (
          <li key={keyOf(item, i)} className="item-card">
            <div className="item-head">
              <strong>Question {i + 1}</strong>
              <RowControls
                index={i}
                count={s.items.length}
                name={`question ${i + 1}`}
                onMove={(to) => setItems(moveItem(s.items, i, to))}
                onRemove={() => setItems(s.items.filter((_, j) => j !== i))}
              />
            </div>
            <TextField
              owner={id}
              path={['items', i, 'question']}
              label="Question"
              value={item.question}
              maxLength={300}
              onChange={(question) => setItem(i, { question })}
            />
            <RichField
              owner={id}
              path={['items', i, 'answer']}
              label="Answer"
              value={item.answer}
              onChange={(answer) => setItem(i, { answer })}
              minHeight={70}
            />
          </li>
        ))}
      </ol>
      <button
        type="button"
        className="btn btn-secondary btn-small"
        disabled={s.items.length >= 30}
        onClick={() =>
          setItems([
            ...s.items,
            { question: '', answer: doc(''), _k: newKey() } as Item,
          ])
        }
      >
        + Add question
      </button>
    </>
  );
}

function TestimonialsSettings({ section, onChange }: Props<'testimonials'>) {
  const s = section.settings;
  const id = section.id;
  type Item = Settings['testimonials']['items'][number];
  const setItems = (items: Item[]) => onChange({ ...s, items });
  const setItem = (i: number, patch: Partial<Item>) =>
    setItems(s.items.map((it, j) => (j === i ? { ...it, ...patch } : it)));
  return (
    <>
      <TextField
        owner={id}
        path={['title']}
        label="Title"
        value={s.title}
        maxLength={120}
        onChange={(title) => onChange({ ...s, title })}
      />
      <h3 className="settings-sub">Quotes ({s.items.length} of 20)</h3>
      {s.items.length === 0 && (
        <p className="muted small">
          No quotes yet. Until you add one, shoppers don&apos;t see this
          section.
        </p>
      )}
      <ol className="item-list">
        {s.items.map((item, i) => (
          <li key={keyOf(item, i)} className="item-card">
            <div className="item-head">
              <strong>Quote {i + 1}</strong>
              <RowControls
                index={i}
                count={s.items.length}
                name={`quote ${i + 1}`}
                onMove={(to) => setItems(moveItem(s.items, i, to))}
                onRemove={() => setItems(s.items.filter((_, j) => j !== i))}
              />
            </div>
            <TextField
              owner={id}
              path={['items', i, 'quote']}
              label="Quote"
              multiline
              value={item.quote}
              maxLength={600}
              onChange={(quote) => setItem(i, { quote })}
            />
            <TextField
              owner={id}
              path={['items', i, 'name']}
              label="Name"
              value={item.name}
              maxLength={80}
              onChange={(name) => setItem(i, { name })}
            />
            <ImageField
              owner={id}
              path={['items', i, 'photoUrl']}
              label="Photo (optional)"
              value={item.photoUrl}
              onChange={(photoUrl) => {
                const { photoUrl: _old, ...rest } = item;
                const next = photoUrl ? { ...rest, photoUrl } : rest;
                setItems(s.items.map((it, j) => (j === i ? next : it)));
              }}
            />
          </li>
        ))}
      </ol>
      <button
        type="button"
        className="btn btn-secondary btn-small"
        disabled={s.items.length >= 20}
        onClick={() =>
          setItems([...s.items, { quote: '', name: '', _k: newKey() } as Item])
        }
      >
        + Add quote
      </button>
    </>
  );
}

/** Editable links (header menu, a footer column). */
function LinkList({
  owner,
  path,
  links,
  onChange,
  noun,
}: {
  owner: string;
  path: (string | number)[];
  links: SectionLink[];
  onChange: (links: SectionLink[]) => void;
  noun: string;
}) {
  return (
    <>
      {links.length === 0 && <p className="muted small">No links yet.</p>}
      <ol className="item-list">
        {links.map((l, i) => (
          <li key={keyOf(l, i)} className="item-card">
            <div className="item-head">
              <strong>
                {noun} {i + 1}
              </strong>
              <RowControls
                index={i}
                count={links.length}
                name={`${noun.toLowerCase()} ${i + 1}`}
                onMove={(to) => onChange(moveItem(links, i, to))}
                onRemove={() => onChange(links.filter((_, j) => j !== i))}
              />
            </div>
            <LinkFields
              owner={owner}
              path={[...path, i]}
              value={l}
              onChange={(v) => onChange(links.map((x, j) => (j === i ? v : x)))}
            />
          </li>
        ))}
      </ol>
      <button
        type="button"
        className="btn btn-secondary btn-small"
        disabled={links.length >= 10}
        onClick={() =>
          onChange([
            ...links,
            { label: '', href: '', _k: newKey() } as SectionLink,
          ])
        }
      >
        + Add link
      </button>
      {links.length >= 10 && (
        <small className="muted"> 10 links is the most.</small>
      )}
    </>
  );
}

function HeaderSettings({ section, onChange }: Props<'header'>) {
  const s = section.settings;
  const id = section.id;
  return (
    <>
      <h3 className="settings-sub">Menu links</h3>
      <LinkList
        owner={id}
        path={['links']}
        links={s.links}
        noun="Link"
        onChange={(links) => onChange({ ...s, links })}
      />
      <h3 className="settings-sub">Options</h3>
      <CheckField
        label="Also show your categories in the menu"
        hint="“All” and your first 6 categories, after the links above. Kept up to date as categories change."
        checked={s.autoCategories}
        onChange={(autoCategories) => onChange({ ...s, autoCategories })}
      />
      <CheckField
        label="Show a search box"
        checked={s.showSearch}
        onChange={(showSearch) => onChange({ ...s, showSearch })}
      />
    </>
  );
}

function FooterSettings({ section, onChange }: Props<'footer'>) {
  const s = section.settings;
  const id = section.id;
  type Column = Settings['footer']['columns'][number];
  const setColumns = (columns: Column[]) => onChange({ ...s, columns });
  const confirm = useConfirm();
  return (
    <>
      <RichField
        owner={id}
        path={['text']}
        label="Footer text"
        value={s.text}
        onChange={(text) => onChange({ ...s, text })}
        minHeight={70}
      />
      <CheckField
        label="List your content pages"
        hint="Links to every published page (About, Shipping, …)."
        checked={s.showPageLinks}
        onChange={(showPageLinks) => onChange({ ...s, showPageLinks })}
      />
      <h3 className="settings-sub">Link columns ({s.columns.length} of 4)</h3>
      <ol className="item-list">
        {s.columns.map((col, ci) => (
          <li key={keyOf(col, ci)} className="item-card">
            <div className="item-head">
              <strong>Column {ci + 1}</strong>
              <RowControls
                index={ci}
                count={s.columns.length}
                name={`column ${ci + 1}`}
                onMove={(to) => setColumns(moveItem(s.columns, ci, to))}
                onRemove={async () => {
                  if (
                    col.links.length > 0 &&
                    !(await confirm({
                      title: `Remove column ${ci + 1}?`,
                      body: `Its ${col.links.length} link(s) are removed from the draft.`,
                      confirm: 'Remove column',
                      danger: true,
                    }))
                  )
                    return;
                  setColumns(s.columns.filter((_, j) => j !== ci));
                }}
              />
            </div>
            <TextField
              owner={id}
              path={['columns', ci, 'title']}
              label="Column heading"
              value={col.title}
              maxLength={60}
              onChange={(title) =>
                setColumns(
                  s.columns.map((c, j) => (j === ci ? { ...c, title } : c))
                )
              }
            />
            <LinkList
              owner={id}
              path={['columns', ci, 'links']}
              links={col.links}
              noun="Link"
              onChange={(links) =>
                setColumns(
                  s.columns.map((c, j) => (j === ci ? { ...c, links } : c))
                )
              }
            />
          </li>
        ))}
      </ol>
      <button
        type="button"
        className="btn btn-secondary btn-small"
        disabled={s.columns.length >= 4}
        onClick={() =>
          setColumns([
            ...s.columns,
            { title: 'Help', links: [], _k: newKey() } as Column,
          ])
        }
      >
        + Add column
      </button>
    </>
  );
}
