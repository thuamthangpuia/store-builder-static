'use client';

import { useApi } from '@/components/dash/ui';
import { useStore } from '@/components/shop/StoreShell';
import {
  pageHeadingIndex,
  Sections,
} from '@/components/shop/sections/Sections';
import type { StoreLayout } from '@/lib/sections';

/** Home page: the home template's sections, in the order the merchant chose. */
export default function StoreHome() {
  const store = useStore();
  const { data: layout } = useApi<StoreLayout>('/store/layout/home');
  // Reserve the screen so the footer does not jump when the page loads.
  if (!layout) return <div style={{ minHeight: '100vh' }} />;
  return (
    <>
      {/* Every page has one h1: the first hero's heading, or the store name. */}
      {pageHeadingIndex(layout) < 0 && (
        <h1 className="sr-only">{store.name}</h1>
      )}
      <Sections layout={layout} />
    </>
  );
}
