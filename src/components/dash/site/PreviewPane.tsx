'use client';

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { storeUrl } from '@/components/dash/session';

/*
 * The live preview: the real storefront in an iframe, in preview mode (it
 * shows drafts). Entering preview is `<path>?preview=<token>`: the store
 * sets its preview cookie and redirects to the path. After that the store's
 * PreviewBridge answers messages, so a reload keeps the page and scroll
 * position, and a selected section can be scrolled into view. Without the
 * bridge (e.g. the page failed to load) the frame is simply reloaded.
 */

export type Device = 'desktop' | 'mobile';

/** The storefront's desktop layout starts above 860px; render at least this wide, scaled to fit. */
const DESKTOP_WIDTH = 1024;
const MOBILE_WIDTH = 390;

type Props = {
  hostname: string;
  path: string;
  token: string | null;
  device: Device;
  /** Bump to reload the preview (after a save). */
  reloadSignal: number;
  /** The section to bring into view, if any. */
  focusSectionId: string | null;
  note?: string | null;
};

export function PreviewPane({
  hostname,
  path,
  token,
  device,
  reloadSignal,
  focusSectionId,
  note,
}: Props) {
  const frame = useRef<HTMLIFrameElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [loading, setLoading] = useState(true);
  /** Until the first page shows, the notice covers the empty frame. */
  const [shown, setShown] = useState(false);
  const bridge = useRef<{ ready: boolean; path: string | null }>({
    ready: false,
    path: null,
  });
  const storeOrigin = useRef('');
  const focusRef = useRef(focusSectionId);
  /** Scroll to the focused section once the store is ready (after loading a page, not after a reload). */
  const scrollOnReady = useRef(false);

  useLayoutEffect(() => {
    storeOrigin.current = new URL(storeUrl(hostname, '/')).origin;
  }, [hostname]);

  // Measure the space so the frame can be scaled to fit.
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      setSize((s) =>
        s.width === r.width && s.height === r.height
          ? s
          : { width: r.width, height: r.height }
      );
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    window.addEventListener('resize', measure);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, []);

  const load = useCallback(
    (to: string) => {
      const el = frame.current;
      if (!el || !token) return;
      bridge.current = { ready: false, path: null };
      setLoading(true);
      const sep = to.includes('?') ? '&' : '?';
      el.src = storeUrl(
        hostname,
        `${to}${sep}preview=${encodeURIComponent(token)}`
      );
    },
    [hostname, token]
  );

  const post = (msg: object) => {
    frame.current?.contentWindow?.postMessage(msg, storeOrigin.current);
  };

  // A new template (path) or token: enter preview there.
  const lastPath = useRef<string | null>(null);
  const lastToken = useRef<string | null>(null);
  useEffect(() => {
    if (!token) return;
    const tokenChanged =
      lastToken.current !== null && lastToken.current !== token;
    const pathChanged = lastPath.current !== path;
    lastPath.current = path;
    lastToken.current = token;
    // A refreshed token keeps the page the merchant navigated to.
    if (pathChanged) {
      scrollOnReady.current = focusRef.current !== null;
      load(path);
    } else if (tokenChanged) load(bridge.current.path ?? path);
  }, [path, token, load]);

  // Saved: reload, keeping the page and scroll position.
  const firstReload = useRef(true);
  useEffect(() => {
    if (firstReload.current) {
      firstReload.current = false;
      return;
    }
    if (bridge.current.ready) {
      bridge.current.ready = false;
      setLoading(true);
      post({ sb: 'reload' });
    } else load(bridge.current.path ?? lastPath.current ?? path);
  }, [reloadSignal]);

  // Show the selected section.
  useEffect(() => {
    focusRef.current = focusSectionId;
    if (!focusSectionId) return;
    if (bridge.current.ready) post({ sb: 'scrollTo', id: focusSectionId });
    else scrollOnReady.current = true;
  }, [focusSectionId]);

  useEffect(() => {
    function onMessage(e: MessageEvent) {
      if (
        e.source !== frame.current?.contentWindow ||
        e.origin !== storeOrigin.current
      )
        return;
      const msg = e.data as { sb?: string; path?: unknown };
      if (msg?.sb === 'ready') {
        bridge.current = {
          ready: true,
          path: typeof msg.path === 'string' ? msg.path : null,
        };
        setLoading(false);
        setShown(true);
        if (scrollOnReady.current && focusRef.current) {
          scrollOnReady.current = false;
          post({ sb: 'scrollTo', id: focusRef.current });
        }
      }
    }
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  const target = device === 'desktop' ? DESKTOP_WIDTH : MOBILE_WIDTH;
  const available = Math.max(size.width - (device === 'mobile' ? 24 : 0), 1);
  const frameWidth =
    device === 'desktop' ? Math.max(available, target) : target;
  // Unmeasured (0) shows at full size rather than at 0%.
  const scale = size.width > 0 ? Math.min(1, available / frameWidth) : 1;
  const frameHeight =
    Math.max(size.height - (device === 'mobile' ? 24 : 0), 0) / scale;

  return (
    <div className={`preview-stage preview-${device}`} ref={box}>
      {(!token || loading) && (
        <div
          className={`preview-status${shown ? '' : ' preview-status-cover'}`}
          role="status"
        >
          {token ? 'Loading preview…' : 'Starting preview…'}
        </div>
      )}
      <div
        className="preview-frame-wrap"
        style={{
          width: frameWidth * scale,
          height: frameHeight * scale,
        }}
      >
        <iframe
          ref={frame}
          title="Store preview"
          className="preview-frame"
          style={{
            width: frameWidth,
            height: frameHeight,
            transform: scale < 1 ? `scale(${scale})` : undefined,
          }}
          onLoad={() => {
            if (!frame.current?.src.startsWith(storeOrigin.current)) return;
            // The store answers with "ready"; if it can't (an error page),
            // stop showing the loading notice anyway.
            post({ sb: 'hello' });
            setTimeout(() => {
              setLoading(false);
              setShown(true);
            }, 1500);
          }}
        />
      </div>
      {(scale < 1 || note) && (
        <div className="preview-scale small">
          {note}
          {note && scale < 1 ? ' · ' : ''}
          {scale < 1 ? `Shown at ${Math.round(scale * 100)}%` : ''}
        </div>
      )}
    </div>
  );
}
