import type { Metadata } from 'next';
import fixture from '@/data/demo.json';
import { StoreShell } from '@/components/shop/StoreShell';

const name = fixture.settings.name;

export const metadata: Metadata = {
  title: { default: name, template: `%s · ${name}` },
};

export default function StoreLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <StoreShell>{children}</StoreShell>;
}
