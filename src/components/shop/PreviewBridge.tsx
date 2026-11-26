'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

/*
 * Talks to the dashboard's site editor when the storefront is shown in its
 * preview iframe (preview mode only). The storefront and the dashboard are
 * on different hosts, so the editor can't reach into the frame; instead:
 *
 *   editor -> store  { sb: 'hello' }          after each load; the store
 *                                              answers with where it is
 *   store -> editor  { sb: 'ready', path }
 *   editor -> store  { sb: 'reload' }         after a draft is saved: reload
 *                                              and come back to the same
 *                                              scroll position
 *   editor -> store  { sb: 'scrollTo', id }   show a section
 *
 * Messages are only taken from the parent window on the dashboard host, and
 * answers only go to that origin. Framing itself is limited to the dashboard
 * by CSP frame-ancestors (proxy.ts).
 */

const SCROLL_KEY = 'sb-preview-scroll';

type Message =
  { sb: 'hello' } | { sb: 'reload' } | { sb: 'scrollTo'; id: string };

function here(): string {
  return `${location.pathname}${location.search}`;
}

/**
 * The editor's origin: the dashboard host on this page's scheme and port
 * (how the dashboard links to stores). If the parent is anything else, the
 * browser drops the message.
 */
function editorOrigin(dashboardHost: string): string {
  return `${location.protocol}//${dashboardHost}${location.port ? `:${location.port}` : ''}`;
}

function announce(dashboardHost: string) {
  if (window.parent === window) return;
  window.parent.postMessage(
    { sb: 'ready', path: here() },
    editorOrigin(dashboardHost)
  );
}

export function PreviewBridge({ dashboardHost }: { dashboardHost: string }) {
  const pathname = usePathname();

  // Tell the editor where the frame is, on load and after in-store navigation
  // (the editor's own "hello" after a load can arrive before this listens).
  useEffect(() => {
    announce(dashboardHost);
  }, [dashboardHost, pathname]);

  useEffect(() => {
    if (window.parent === window) return;

    // Back at the scroll position from before a reload.
    try {
      const saved = sessionStorage.getItem(SCROLL_KEY);
      if (saved) {
        sessionStorage.removeItem(SCROLL_KEY);
        const { path, y } = JSON.parse(saved) as { path: string; y: number };
        if (path === here() && Number.isFinite(y))
          requestAnimationFrame(() => window.scrollTo(0, y));
      }
    } catch {
      // Storage can be unavailable in a third-party frame; start at the top.
    }

    function onMessage(e: MessageEvent) {
      if (e.source !== window.parent) return;
      let host: string;
      try {
        host = new URL(e.origin).hostname;
      } catch {
        return;
      }
      if (host !== dashboardHost) return;
      const msg = e.data as Message;
      if (!msg || typeof msg !== 'object') return;
      if (msg.sb === 'hello') {
        window.parent.postMessage({ sb: 'ready', path: here() }, e.origin);
      } else if (msg.sb === 'reload') {
        try {
          sessionStorage.setItem(
            SCROLL_KEY,
            JSON.stringify({ path: here(), y: window.scrollY })
          );
        } catch {
          // Reload at the top instead.
        }
        location.reload();
      } else if (msg.sb === 'scrollTo' && typeof msg.id === 'string') {
        const el = document.querySelector<HTMLElement>(
          `[data-section-id="${CSS.escape(msg.id)}"]`
        );
        if (!el) return;
        const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
        el.scrollIntoView({
          block: 'start',
          behavior: reduce ? 'auto' : 'smooth',
        });
        el.classList.remove('is-highlighted');
        void el.offsetWidth;
        el.classList.add('is-highlighted');
      }
    }
    window.addEventListener('message', onMessage);
    // The editor shows its own controls, so the preview bar isn't needed.
    document.documentElement.classList.add('sb-embedded');
    return () => window.removeEventListener('message', onMessage);
  }, [dashboardHost]);

  return null;
}
