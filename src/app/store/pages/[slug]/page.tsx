import type { Metadata } from 'next';
import fixture from '@/data/demo.json';
import { pristineGet } from '@/lib/backend/routes';
import { textToRichText, type RichTextDoc } from '@/lib/rich-text';
import type { StoreLayout } from '@/lib/sections';
import { RichText } from '@/components/shop/RichText';
import { Sections } from '@/components/shop/sections/Sections';

type Props = { params: Promise<{ slug: string }> };

type Page = {
  slug: string;
  title: string;
  body: string;
  /** Formatted text; pages saved before it existed only have body. */
  content: RichTextDoc | null;
};

// Pages can't be edited in this demo, so each is built once from the snapshot.
export const dynamicParams = false;

export function generateStaticParams() {
  return fixture.pages
    .filter((p) => p.published)
    .map((p) => ({ slug: p.slug }));
}

const getPage = (slug: string) => pristineGet<Page>(`/store/pages/${slug}`);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: getPage((await params).slug).title };
}

/** A content page: the page template, with the page itself in page_content. */
export default async function ContentPage({ params }: Props) {
  const page = getPage((await params).slug);
  const layout = pristineGet<StoreLayout>('/store/layout/page');
  const content = (
    <div className="wrap">
      <h1 className="page-title">{page.title}</h1>
      <RichText doc={page.content ?? textToRichText(page.body)} />
    </div>
  );
  return <Sections layout={layout} slots={{ page_content: content }} />;
}
