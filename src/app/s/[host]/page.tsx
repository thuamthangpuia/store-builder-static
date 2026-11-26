import { requireLayout, requireStore } from '@/lib/api-server';
import {
  pageHeadingIndex,
  Sections,
} from '@/components/shop/sections/Sections';

type Props = { params: Promise<{ host: string }> };

/** Home page: the home template's sections, in the order the merchant chose. */
export default async function StoreHome({ params }: Props) {
  const host = decodeURIComponent((await params).host);
  const [store, layout] = await Promise.all([
    requireStore(host),
    requireLayout(host, 'home'),
  ]);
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
