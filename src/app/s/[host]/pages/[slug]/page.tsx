import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { requireLayout, storeApiOrNull } from '@/lib/api-server';
import { textToRichText, type RichTextDoc } from '@/lib/rich-text';
import { RichText } from '@/components/shop/RichText';
import { Sections } from '@/components/shop/sections/Sections';

type Props = { params: Promise<{ host: string; slug: string }> };

type Page = {
  slug: string;
  title: string;
  body: string;
  /** Formatted text; pages saved before it existed only have body. */
  content: RichTextDoc | null;
  updatedAt: string;
};

/** Once per request for both the metadata and the page. */
const getPage = cache((host: string, slug: string) =>
  storeApiOrNull<Page>(host, `/store/pages/${encodeURIComponent(slug)}`)
);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { host, slug } = await params;
  const page = await getPage(decodeURIComponent(host), slug);
  return { title: page?.title ?? 'Page not found' };
}

/** A content page: the page template, with the page itself in page_content. */
export default async function ContentPage({ params }: Props) {
  const { host: rawHost, slug } = await params;
  const host = decodeURIComponent(rawHost);
  const [page, layout] = await Promise.all([
    getPage(host, slug),
    requireLayout(host, 'page'),
  ]);
  if (!page) notFound();
  const content = (
    <div className="wrap">
      <h1 className="page-title">{page.title}</h1>
      <RichText doc={page.content ?? textToRichText(page.body)} />
    </div>
  );
  return <Sections layout={layout} slots={{ page_content: content }} />;
}
