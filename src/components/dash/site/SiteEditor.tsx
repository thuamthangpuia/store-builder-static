'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api, ApiError, errorText } from '@/lib/api';
import type { Section, SectionType, Template } from '@/lib/sections';
import type { SiteTheme } from '@/lib/types';
import {
  copySection,
  MAX_SECTIONS,
  issuesToErrors,
  newSection,
  REQUIRED_SECTION,
  SECTION_INFO,
  sectionErrors,
  sectionSummary,
  TARGETS,
  TEMPLATE_HELP,
  TEMPLATE_SECTION_TYPES,
  themeErrors,
  withKeys,
  withoutKeys,
  type EditorTarget,
  type FieldErrors,
} from '@/lib/site-editor';
import { storeUrl, useSession } from '@/components/dash/session';
import { ErrorsContext, moveItem } from './fields';
import { PreviewPane, type Device } from './PreviewPane';
import { SectionSettings, type Category } from './SectionSettings';
import { ThemeSettings } from './ThemeSettings';
import { PageSkeleton, StatusBadge, useConfirm, useToast } from '../ui';
import { useRouter } from 'next/navigation';

/*
 * The site editor: pick a template (or the theme), edit its sections, see
 * the draft in the live preview, then publish.
 *
 * Saving: edits are saved to the draft automatically, a second after the
 * last change (drafts are invisible to shoppers, so there's nothing to
 * protect by asking first, and the preview can follow along). "Save now"
 * and Ctrl/Cmd+S save at once. A change the API would refuse (a bad link,
 * a missing question) isn't sent: the field says what's wrong and the
 * status says the change isn't saved. Leaving with unsaved edits asks first.
 */

type TemplateView = {
  template: Template;
  draft: { sections: Section[] };
  published: { sections: Section[] };
  version: number;
  hasUnpublishedChanges: boolean;
  dropped: { draft: number; published: number };
};

type ThemeView = {
  draft: SiteTheme;
  published: SiteTheme;
  version: number;
  hasUnpublishedChanges: boolean;
};

type SiteView = {
  templates: Record<Template, TemplateView>;
  theme: ThemeView;
  hasUnpublishedChanges: boolean;
};

type Doc = { sections: Record<Template, Section[]>; theme: SiteTheme };
type Meta = Record<EditorTarget, { version: number; unpublished: boolean }>;

const TEMPLATE_KEYS: Template[] = [
  'home',
  'product',
  'list',
  'page',
  'header',
  'footer',
];
const ALL_TARGETS: EditorTarget[] = [...TEMPLATE_KEYS, 'theme'];
const AUTOSAVE_MS = 1000;
/** Refresh the 30-minute preview token this long before it expires. */
const TOKEN_MARGIN_MS = 3 * 60 * 1000;

const zeroSeq = (): Record<EditorTarget, number> =>
  Object.fromEntries(ALL_TARGETS.map((t) => [t, 0])) as Record<
    EditorTarget,
    number
  >;

function docFromView(view: SiteView): Doc {
  return {
    sections: Object.fromEntries(
      TEMPLATE_KEYS.map((t) => [
        t,
        view.templates[t].draft.sections.map((s) => withKeys(s)),
      ])
    ) as Record<Template, Section[]>,
    theme: view.theme.draft,
  };
}

function metaFromView(view: SiteView): Meta {
  const meta = {} as Meta;
  for (const t of TEMPLATE_KEYS)
    meta[t] = {
      version: view.templates[t].version,
      unpublished: view.templates[t].hasUnpublishedChanges,
    };
  meta.theme = {
    version: view.theme.version,
    unpublished: view.theme.hasUnpublishedChanges,
  };
  return meta;
}

function errorsFor(target: EditorTarget, doc: Doc): FieldErrors {
  if (target === 'theme') return themeErrors(doc.theme);
  return Object.assign({}, ...doc.sections[target].map(sectionErrors));
}

const ownerPrefix = (owner: string) => `${owner}/`;

type SaveState =
  | { kind: 'idle' }
  | { kind: 'saving' }
  | { kind: 'error'; message: string }
  | { kind: 'conflict' };

export function SiteEditor() {
  const { store, role } = useSession();
  // The API allows publish and discard to the owner only.
  const isOwner = role === 'owner';
  const [view, setView] = useState<SiteView | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [doc, setDocState] = useState<Doc | null>(null);
  const docRef = useRef<Doc | null>(null);
  const metaRef = useRef<Meta | null>(null);
  const [meta, setMetaState] = useState<Meta | null>(null);
  const seq = useRef(zeroSeq());
  const savedSeq = useRef(zeroSeq());
  const [, setTick] = useState(0); // re-render when seq refs change
  const [save, setSave] = useState<SaveState>({ kind: 'idle' });
  const [serverErrors, setServerErrors] = useState<FieldErrors>({});
  const [otherErrors, setOtherErrors] = useState<string[]>([]);
  const [showAll, setShowAll] = useState(false);
  const toast = useToast();
  const confirm = useConfirm();
  const router = useRouter();
  const [busy, setBusy] = useState<null | 'publish' | 'discard'>(null);
  const [generation, setGeneration] = useState(0);

  const [target, setTarget] = useState<EditorTarget>('home');
  const [selected, setSelected] = useState<string | null>(null);
  const [device, setDevice] = useState<Device>('desktop');
  const [mobileView, setMobileView] = useState<'edit' | 'preview'>('edit');
  const [reloadSignal, setReloadSignal] = useState(0);
  const [token, setToken] = useState<string | null>(null);
  const [categories, setCategories] = useState<Category[] | null>(null);
  const [paths, setPaths] = useState<{
    product: string | null;
    page: string | null;
  } | null>(null);

  const settingsTitle = useRef<HTMLHeadingElement>(null);
  // Opening a section's settings moves focus to them (like a new view).
  useEffect(() => {
    if (selected) settingsTitle.current?.focus();
  }, [selected]);

  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inFlight = useRef<Promise<void> | null>(null);
  const again = useRef(false);
  const conflict = useRef(false);

  const setDoc = (next: Doc) => {
    docRef.current = next;
    setDocState(next);
  };
  const setMeta = (next: Meta) => {
    metaRef.current = next;
    setMetaState(next);
  };

  const applyView = useCallback((v: SiteView, replaceDoc: boolean) => {
    setView(v);
    setMeta(metaFromView(v));
    if (replaceDoc) {
      setDoc(docFromView(v));
      seq.current = zeroSeq();
      savedSeq.current = zeroSeq();
      setServerErrors({});
      setOtherErrors([]);
      setShowAll(false);
      setGeneration((g) => g + 1);
    }
  }, []);

  // ------------------------------------------------------------ loading

  const loadSite = useCallback(async () => {
    try {
      const v = await api<SiteView>('/admin/site');
      applyView(v, true);
      conflict.current = false;
      setSave({ kind: 'idle' });
      setLoadError(null);
    } catch (err) {
      setLoadError(errorText(err));
    }
  }, [applyView]);

  useEffect(() => {
    loadSite();
    api<{ items: Category[] }>('/admin/categories')
      .then((r) => setCategories(r.items.map(({ id, name }) => ({ id, name }))))
      .catch(() => setCategories([]));
    Promise.all([
      api<{ items: { slug: string }[] }>(
        '/admin/products?status=active&limit=1'
      ).catch(() => ({ items: [] })),
      api<{ items: { slug: string; published: boolean }[] }>(
        '/admin/pages'
      ).catch(() => ({ items: [] })),
    ]).then(([products, pages]) =>
      setPaths({
        product: products.items[0]
          ? `/products/${encodeURIComponent(products.items[0].slug)}`
          : null,
        page: (() => {
          const p = pages.items.find((x) => x.published);
          return p ? `/pages/${encodeURIComponent(p.slug)}` : null;
        })(),
      })
    );
  }, [loadSite]);

  // The preview token: minted on open, refreshed before it expires.
  useEffect(() => {
    let cancelled = false;
    let refresh: ReturnType<typeof setTimeout> | null = null;
    async function mint() {
      try {
        const r = await api<{ token: string; expiresAt: string }>(
          '/admin/site/preview-token',
          { method: 'POST' }
        );
        if (cancelled) return;
        setToken(r.token);
        const wait = Math.max(
          30_000,
          new Date(r.expiresAt).getTime() - Date.now() - TOKEN_MARGIN_MS
        );
        refresh = setTimeout(mint, wait);
      } catch (err) {
        if (cancelled) return;
        toast(`The preview couldn’t start: ${errorText(err)}`, 'error');
        refresh = setTimeout(mint, 60_000);
      }
    }
    mint();
    return () => {
      cancelled = true;
      if (refresh) clearTimeout(refresh);
    };
  }, []);

  // ------------------------------------------------------------ saving

  const isDirty = (t: EditorTarget) => seq.current[t] !== savedSeq.current[t];
  const dirtyTargets = () => ALL_TARGETS.filter(isDirty);

  const clientErrors = useMemo<FieldErrors>(
    () =>
      doc
        ? Object.assign({}, ...ALL_TARGETS.map((t) => errorsFor(t, doc)))
        : {},
    [doc]
  );

  const saveTarget = async (t: EditorTarget): Promise<boolean> => {
    const d = docRef.current!;
    const m = metaRef.current!;
    const at = seq.current[t];
    const sent = t === 'theme' ? null : withoutKeys(d.sections[t]);
    try {
      if (t === 'theme') {
        const r = await api<ThemeView>('/admin/site/theme', {
          method: 'PUT',
          body: { theme: d.theme, version: m.theme.version },
        });
        setMeta({
          ...metaRef.current!,
          theme: { version: r.version, unpublished: r.hasUnpublishedChanges },
        });
      } else {
        const r = await api<TemplateView>(`/admin/site/${t}`, {
          method: 'PUT',
          body: { sections: sent, version: m[t].version },
        });
        setMeta({
          ...metaRef.current!,
          [t]: { version: r.version, unpublished: r.hasUnpublishedChanges },
        });
      }
      savedSeq.current[t] = at;
      // Errors the API gave for what was just saved are fixed now.
      const owners = t === 'theme' ? ['theme'] : (sent ?? []).map((s) => s.id);
      setServerErrors((prev) =>
        Object.fromEntries(
          Object.entries(prev).filter(
            ([k]) => !owners.some((o) => k.startsWith(ownerPrefix(o)))
          )
        )
      );
      return true;
    } catch (err) {
      if (err instanceof ApiError && err.code === 'version_conflict') {
        conflict.current = true;
        setSave({ kind: 'conflict' });
        return false;
      }
      if (err instanceof ApiError && err.status === 400) {
        const { fields, other } = issuesToErrors(err.details, (path) => {
          if (t === 'theme')
            return path[0] === 'theme'
              ? { key: 'theme', rest: path.slice(1) }
              : null;
          if (
            path[0] === 'sections' &&
            typeof path[1] === 'number' &&
            path[2] === 'settings' &&
            sent?.[path[1]]
          )
            return { key: sent[path[1]]!.id, rest: path.slice(3) };
          return null;
        });
        setServerErrors((prev) => ({ ...prev, ...fields }));
        setOtherErrors(
          other.length > 0 || Object.keys(fields).length > 0
            ? other
            : [err.message]
        );
        setSave({
          kind: 'error',
          message:
            'Some settings weren’t accepted. See the highlighted fields.',
        });
        return false;
      }
      setSave({ kind: 'error', message: errorText(err) });
      return false;
    }
  };

  /** Save every changed template and the theme; resolves when done. */
  const saveNow = useCallback(async (): Promise<void> => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    if (inFlight.current) {
      again.current = true;
      return inFlight.current;
    }
    if (conflict.current || !docRef.current) return;
    const run = (async () => {
      let saved = false;
      let failed = false;
      do {
        again.current = false;
        const d = docRef.current!;
        const todo = dirtyTargets().filter(
          (t) => Object.keys(errorsFor(t, d)).length === 0
        );
        if (todo.length === 0) break;
        setSave({ kind: 'saving' });
        for (const t of todo) {
          if (conflict.current) break;
          if (await saveTarget(t)) saved = true;
          else failed = true;
        }
      } while (again.current && !conflict.current && !failed);
      if (!failed && !conflict.current) {
        setSave({ kind: 'idle' });
        setOtherErrors([]);
      }
      if (saved) setReloadSignal((n) => n + 1);
      setTick((n) => n + 1);
    })();
    inFlight.current = run;
    try {
      await run;
    } finally {
      inFlight.current = null;
    }
    // Edits made while this ran have scheduled their own save. A failed
    // save isn't retried on its own: the next edit (the fix) saves again.
  }, []);

  const schedule = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      timer.current = null;
      void saveNow();
    }, AUTOSAVE_MS);
  };

  /** Change one template's sections or the theme. */
  const edit = (t: EditorTarget, change: (d: Doc) => Doc, owner?: string) => {
    const d = docRef.current;
    if (!d) return;
    setDoc(change(d));
    seq.current[t]++;
    setTick((n) => n + 1);
    if (owner)
      setServerErrors((prev) =>
        Object.fromEntries(
          Object.entries(prev).filter(
            ([k]) => !k.startsWith(ownerPrefix(owner))
          )
        )
      );
    if (!conflict.current) schedule();
  };

  const setSections = (
    t: Template,
    fn: (list: Section[]) => Section[],
    owner?: string
  ) =>
    edit(
      t,
      (d) => ({ ...d, sections: { ...d.sections, [t]: fn(d.sections[t]) } }),
      owner
    );

  // Warn before leaving with edits that aren't saved.
  const anyDirty = doc !== null && dirtyTargets().length > 0;
  const unsafeToLeave = anyDirty || save.kind === 'saving';
  useEffect(() => {
    if (!unsafeToLeave) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    // In-app links (the dashboard menu) don't fire beforeunload.
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.('a[href]');
      if (!a || (a as HTMLAnchorElement).target === '_blank') return;
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey)
        return;
      // Hold the click, ask, then follow the link.
      e.preventDefault();
      e.stopPropagation();
      const url = new URL((a as HTMLAnchorElement).href);
      void confirm({
        title: 'Leave without saving?',
        body: 'Some changes aren’t saved yet and will be lost if you leave.',
        confirm: 'Leave',
        cancel: 'Stay',
        danger: true,
      }).then((ok) => {
        if (!ok) return;
        if (url.origin === location.origin)
          router.push(url.pathname + url.search);
        else location.assign(url.href);
      });
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    document.addEventListener('click', onClick, true);
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      document.removeEventListener('click', onClick, true);
    };
  }, [unsafeToLeave, confirm, router]);

  // Ctrl/Cmd+S saves now.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        setShowAll(true);
        void saveNow();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [saveNow]);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    []
  );

  // ------------------------------------------------------------ publish

  async function publish() {
    setShowAll(true);
    await saveNow();
    if (conflict.current) return;
    if (dirtyTargets().length > 0) {
      toast(
        'Some changes can’t be saved yet. Fix the highlighted fields, then publish.',
        'error'
      );
      return;
    }
    if (
      !(await confirm({
        title: 'Publish your changes?',
        body: 'Shoppers see the new layout and theme straight away.',
        confirm: 'Publish',
      }))
    )
      return;
    setBusy('publish');
    try {
      const v = await api<SiteView>('/admin/site/publish', { method: 'POST' });
      applyView(v, false);
      toast('Published. Shoppers now see your changes.', 'ok');
    } catch (err) {
      toast(errorText(err), 'error');
    } finally {
      setBusy(null);
    }
  }

  async function discard() {
    if (
      !(await confirm({
        title: 'Discard every unpublished change?',
        body: 'The pages, header, footer and theme go back to what shoppers see now. This can’t be undone.',
        confirm: 'Discard changes',
        danger: true,
      }))
    )
      return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    if (inFlight.current) await inFlight.current.catch(() => {});
    setBusy('discard');
    try {
      const v = await api<SiteView>('/admin/site/discard', { method: 'POST' });
      applyView(v, true);
      conflict.current = false;
      setSave({ kind: 'idle' });
      setReloadSignal((n) => n + 1);
      setSelected(null);
      toast('Changes discarded.', 'ok');
    } catch (err) {
      toast(errorText(err), 'error');
    } finally {
      setBusy(null);
    }
  }

  async function reloadAfterConflict() {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    await loadSite();
    setSelected(null);
    setReloadSignal((n) => n + 1);
  }

  // ------------------------------------------------------------ render

  if (loadError && !doc)
    return <div className="alert alert-error">{loadError}</div>;
  if (!doc || !meta || !view || !store) return <PageSkeleton cards={3} />;

  const unpublished = ALL_TARGETS.some((t) => meta[t].unpublished) || anyDirty;
  const blockedTargets = ALL_TARGETS.filter(
    (t) => isDirty(t) && Object.keys(errorsFor(t, doc)).length > 0
  );
  const blockedCount = blockedTargets.reduce(
    (n, t) => n + Object.keys(errorsFor(t, doc)).length,
    0
  );
  const label = (t: EditorTarget) => TARGETS.find((x) => x.key === t)!.label;

  let status: { text: string; tone: string };
  if (save.kind === 'conflict')
    status = { text: 'Not saved: the site changed elsewhere', tone: 'error' };
  else if (save.kind === 'saving') status = { text: 'Saving…', tone: 'busy' };
  else if (save.kind === 'error') status = { text: 'Not saved', tone: 'error' };
  else if (blockedTargets.length > 0)
    status = {
      text: `Not saved: ${blockedCount} field${blockedCount === 1 ? '' : 's'} to fix (${blockedTargets.map(label).join(', ')})`,
      tone: 'error',
    };
  else if (anyDirty) status = { text: 'Unsaved changes', tone: 'busy' };
  else status = { text: 'All changes saved', tone: 'ok' };

  const previewPath = (() => {
    if (target === 'list') return { path: '/products', note: null };
    if (target === 'product')
      return paths?.product
        ? { path: paths.product, note: null }
        : {
            path: '/products',
            note: paths
              ? 'Add an active product to preview the product page.'
              : null,
          };
    if (target === 'page')
      return paths?.page
        ? { path: paths.page, note: null }
        : {
            path: '/',
            note: paths
              ? 'Publish a content page (under Pages) to preview this template.'
              : null,
          };
    return { path: '/', note: null };
  })();

  const isTemplate = target !== 'theme';
  const sections = isTemplate ? doc.sections[target] : [];
  const single = target === 'header' || target === 'footer';
  const selectedSection = single
    ? (sections[0] ?? null)
    : (sections.find((s) => s.id === selected) ?? null);
  const required = isTemplate ? REQUIRED_SECTION[target] : undefined;
  const dropped = isTemplate ? view.templates[target].dropped.draft : 0;

  function chooseTarget(t: EditorTarget) {
    setTarget(t);
    setSelected(null);
  }

  return (
    <ErrorsContext.Provider
      value={{ client: clientErrors, server: serverErrors, showAll }}
    >
      <div className={`site-editor show-${mobileView}`}>
        <div className="se-head">
          <h1>Site editor</h1>
          <span
            className={`se-status se-status-${status.tone}`}
            role="status"
            aria-live="polite"
          >
            {status.text}
          </span>
          {unpublished ? (
            <StatusBadge tone="warning" label="Unpublished changes" />
          ) : (
            <StatusBadge tone="success" label="Live site is up to date" />
          )}
          <span className="spacer" />
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              setShowAll(true);
              void saveNow();
            }}
            disabled={!anyDirty || save.kind === 'saving'}
            title="Changes save automatically; this saves straight away (Ctrl+S)"
          >
            {save.kind === 'saving' ? 'Saving…' : 'Save now'}
          </button>
          {!isOwner && (
            <span id="se-owner-hint" className="small muted">
              Only the store owner can publish
            </span>
          )}
          <button
            type="button"
            className="btn btn-danger"
            onClick={discard}
            disabled={!isOwner || !unpublished || busy !== null}
            aria-describedby={isOwner ? undefined : 'se-owner-hint'}
          >
            {busy === 'discard' ? 'Discarding…' : 'Discard changes'}
          </button>
          <button
            type="button"
            className="btn"
            onClick={publish}
            disabled={
              !isOwner ||
              !unpublished ||
              busy !== null ||
              save.kind === 'conflict'
            }
            aria-describedby={isOwner ? undefined : 'se-owner-hint'}
          >
            {busy === 'publish' ? 'Publishing…' : 'Publish'}
          </button>
        </div>

        {save.kind === 'conflict' && (
          <div className="alert alert-error se-alert">
            Someone else changed the site since you opened the editor, so your
            latest changes weren’t saved (nothing was overwritten).{' '}
            <button
              type="button"
              className="btn btn-small"
              onClick={reloadAfterConflict}
            >
              Reload their version
            </button>{' '}
            <span className="small">
              Reloading drops your unsaved changes in this editor.
            </span>
          </div>
        )}
        {save.kind === 'error' && (
          <div className="alert alert-error se-alert" role="alert">
            {save.message}
            {otherErrors.length > 0 && (
              <ul className="se-issues">
                {otherErrors.map((m, i) => (
                  <li key={i}>{m}</li>
                ))}
              </ul>
            )}
          </div>
        )}

        <div className="se-switch" role="group" aria-label="Show">
          <button
            type="button"
            aria-pressed={mobileView === 'edit'}
            onClick={() => setMobileView('edit')}
          >
            Edit
          </button>
          <button
            type="button"
            aria-pressed={mobileView === 'preview'}
            onClick={() => setMobileView('preview')}
          >
            Preview
          </button>
        </div>

        <div className="se-body">
          <section className="se-panel" aria-label="Settings">
            <nav className="se-targets" aria-label="What to edit">
              {TARGETS.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  className={target === t.key ? 'active' : ''}
                  aria-current={target === t.key ? 'true' : undefined}
                  onClick={() => chooseTarget(t.key)}
                >
                  {t.label}
                  {(meta[t.key].unpublished || isDirty(t.key)) && (
                    <span className="se-dot" title="Has unpublished changes">
                      <span className="sr-only"> (unpublished changes)</span>
                    </span>
                  )}
                </button>
              ))}
            </nav>
            <p className="muted small se-help">{TEMPLATE_HELP[target]}</p>

            {target === 'theme' && (
              <ThemeSettings
                key={`theme-${generation}`}
                theme={doc.theme}
                onChange={(theme) =>
                  edit('theme', (d) => ({ ...d, theme }), 'theme')
                }
              />
            )}

            {isTemplate && dropped > 0 && (
              <div className="alert alert-info">
                {dropped} saved section{dropped === 1 ? '' : 's'} couldn’t be
                read (an old or unknown kind) and {dropped === 1 ? 'is' : 'are'}{' '}
                left out. Your next change here removes{' '}
                {dropped === 1 ? 'it' : 'them'} for good.
              </div>
            )}

            {isTemplate && !single && !selectedSection && (
              <SectionList
                template={target}
                sections={sections}
                required={required}
                onSelect={setSelected}
                onChange={(fn) => setSections(target, fn)}
              />
            )}

            {isTemplate && selectedSection && (
              <div className="se-settings">
                {!single && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-small se-back"
                    onClick={() => {
                      const id = selectedSection.id;
                      setSelected(null);
                      requestAnimationFrame(() =>
                        document
                          .querySelector<HTMLElement>(
                            `[data-row="${id}"] .sec-main`
                          )
                          ?.focus()
                      );
                    }}
                  >
                    ← All sections
                  </button>
                )}
                <h2
                  className="se-settings-title"
                  tabIndex={-1}
                  ref={settingsTitle}
                >
                  {SECTION_INFO[selectedSection.type].label}
                </h2>
                <SectionSettings
                  key={`${generation}-${selectedSection.id}`}
                  section={selectedSection}
                  categories={categories}
                  onChange={(settings) =>
                    setSections(
                      target,
                      (list) =>
                        list.map((s) =>
                          s.id === selectedSection.id
                            ? ({ ...s, settings } as Section)
                            : s
                        ),
                      selectedSection.id
                    )
                  }
                />
              </div>
            )}
          </section>

          <section className="se-preview" aria-label="Preview">
            <div className="se-preview-bar">
              <div className="se-device" role="group" aria-label="Preview size">
                <button
                  type="button"
                  aria-pressed={device === 'desktop'}
                  onClick={() => setDevice('desktop')}
                >
                  Desktop
                </button>
                <button
                  type="button"
                  aria-pressed={device === 'mobile'}
                  onClick={() => setDevice('mobile')}
                >
                  Mobile
                </button>
              </div>
              <span className="muted small se-preview-path">
                Draft preview · {previewPath.path}
              </span>
              <span className="spacer" />
              <button
                type="button"
                className="btn btn-secondary btn-small"
                onClick={() => setReloadSignal((n) => n + 1)}
              >
                Refresh
              </button>
              <a
                className="btn btn-secondary btn-small"
                href={storeUrl(store.hostname)}
                target="_blank"
                rel="noreferrer"
              >
                Live store ↗
              </a>
            </div>
            <PreviewPane
              hostname={store.hostname}
              path={previewPath.path}
              token={token}
              device={device}
              reloadSignal={reloadSignal}
              focusSectionId={selectedSection?.id ?? null}
              note={previewPath.note}
            />
          </section>
        </div>
      </div>
    </ErrorsContext.Provider>
  );
}

// ------------------------------------------------------------ section list

function SectionList({
  template,
  sections,
  required,
  onSelect,
  onChange,
}: {
  template: Template;
  sections: Section[];
  required: SectionType | undefined;
  onSelect: (id: string) => void;
  onChange: (fn: (list: Section[]) => Section[]) => void;
}) {
  const full = sections.length >= MAX_SECTIONS;
  const confirm = useConfirm();

  const focusRow = (id: string, part: string) =>
    requestAnimationFrame(() => {
      const row = document.querySelector(`[data-row="${id}"]`);
      const el =
        row?.querySelector<HTMLButtonElement>(`${part}:not(:disabled)`) ??
        row?.querySelector<HTMLButtonElement>('.sec-main');
      el?.focus();
    });

  function move(i: number, to: number) {
    const id = sections[i]!.id;
    onChange((list) => moveItem(list, i, to));
    // Keep focus on the moved section's button (or its other arrow at an end).
    focusRow(id, to < i ? '.move-up' : '.move-down');
  }

  async function remove(s: Section) {
    const name = sectionSummary(s) || SECTION_INFO[s.type].label;
    if (
      !(await confirm({
        title: `Remove the “${name}” ${SECTION_INFO[s.type].label.toLowerCase()} section?`,
        body: 'Its settings are deleted from the draft.',
        confirm: 'Remove section',
        danger: true,
      }))
    )
      return;
    const i = sections.findIndex((x) => x.id === s.id);
    const next = sections[i + 1] ?? sections[i - 1];
    onChange((list) => list.filter((x) => x.id !== s.id));
    if (next) focusRow(next.id, '.sec-main');
    else
      requestAnimationFrame(() =>
        document.querySelector<HTMLElement>('.add-section-toggle')?.focus()
      );
  }

  function duplicate(i: number) {
    const copy = copySection(sections[i]!);
    onChange((list) => [...list.slice(0, i + 1), copy, ...list.slice(i + 1)]);
    focusRow(copy.id, '.sec-main');
  }

  function add(type: SectionType) {
    const s = newSection(type);
    onChange((list) => [...list, s]);
    onSelect(s.id);
  }

  return (
    <>
      <h2 className="se-list-title">
        Sections{' '}
        <span className="muted small">
          ({sections.length} of {MAX_SECTIONS})
        </span>
      </h2>
      {sections.length === 0 && (
        <p className="muted small">
          No sections yet. This page shows only the header and footer.
        </p>
      )}
      <ol className="sec-list">
        {sections.map((s, i) => {
          const info = SECTION_INFO[s.type];
          const isRequired = s.type === required;
          const summary = sectionSummary(s);
          const name = summary ? `${info.label}: ${summary}` : info.label;
          return (
            <li key={s.id} className="sec-row" data-row={s.id}>
              <button
                type="button"
                className="sec-main"
                onClick={() => onSelect(s.id)}
              >
                <span className="sec-label">
                  {info.label}
                  {isRequired && <StatusBadge label="Required" />}
                </span>
                {summary && <span className="sec-summary">{summary}</span>}
              </button>
              <div className="row-controls">
                <button
                  type="button"
                  className="icon-btn move-up"
                  aria-label={`Move ${name} up`}
                  title="Move up"
                  disabled={i === 0}
                  onClick={() => move(i, i - 1)}
                >
                  ↑
                </button>
                <button
                  type="button"
                  className="icon-btn move-down"
                  aria-label={`Move ${name} down`}
                  title="Move down"
                  disabled={i === sections.length - 1}
                  onClick={() => move(i, i + 1)}
                >
                  ↓
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  aria-label={
                    isRequired
                      ? `Duplicate ${name} (not possible: a page has exactly one)`
                      : `Duplicate ${name}`
                  }
                  title={
                    isRequired
                      ? 'Required section: there can only be one'
                      : full
                        ? `A page can have at most ${MAX_SECTIONS} sections`
                        : 'Duplicate'
                  }
                  disabled={isRequired || full}
                  onClick={() => duplicate(i)}
                >
                  ⧉
                </button>
                <button
                  type="button"
                  className="icon-btn icon-btn-danger"
                  aria-label={
                    isRequired
                      ? `Remove ${name} (not possible: this page needs it)`
                      : `Remove ${name}`
                  }
                  title={
                    isRequired
                      ? 'Required section: this page needs it'
                      : 'Remove'
                  }
                  disabled={isRequired}
                  onClick={() => remove(s)}
                >
                  ✕
                </button>
              </div>
            </li>
          );
        })}
      </ol>
      {required && (
        <p className="muted small">
          “{SECTION_INFO[required].label}” is required: it’s where this page’s
          main content goes, so it can’t be removed or duplicated. Move sections
          above or below it.
        </p>
      )}
      <AddSectionMenu
        types={TEMPLATE_SECTION_TYPES[template].filter((t) => t !== required)}
        full={full}
        onAdd={add}
      />
    </>
  );
}

function AddSectionMenu({
  types,
  full,
  onAdd,
}: {
  types: readonly SectionType[];
  full: boolean;
  onAdd: (type: SectionType) => void;
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    box.current?.querySelector<HTMLButtonElement>('.add-option')?.focus();
    const onDown = (e: MouseEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  const close = () => {
    setOpen(false);
    toggle.current?.focus();
  };

  return (
    <div
      className="add-section"
      ref={box}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && open) {
          e.stopPropagation();
          close();
        }
        if (open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
          const items = Array.from(
            box.current?.querySelectorAll<HTMLButtonElement>('.add-option') ??
              []
          );
          const i = items.indexOf(document.activeElement as HTMLButtonElement);
          const next =
            items[
              (i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) %
                items.length
            ];
          next?.focus();
          e.preventDefault();
        }
      }}
    >
      <button
        ref={toggle}
        type="button"
        className="btn btn-block add-section-toggle"
        aria-expanded={open}
        aria-controls="add-section-options"
        disabled={full}
        onClick={() => setOpen((o) => !o)}
      >
        + Add section
      </button>
      {full && (
        <small className="muted">
          A page can have at most {MAX_SECTIONS} sections. Remove one to add
          another.
        </small>
      )}
      {open && (
        <ul id="add-section-options" className="add-options">
          {types.map((t) => (
            <li key={t}>
              <button
                type="button"
                className="add-option"
                onClick={() => {
                  setOpen(false);
                  onAdd(t);
                }}
              >
                <strong>{SECTION_INFO[t].label}</strong>
                <span>{SECTION_INFO[t].description}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
