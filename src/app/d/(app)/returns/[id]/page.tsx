import { ReturnDetail } from '@/components/dash/ReturnDetail';

export const metadata = { title: 'Return' };

export default async function ReturnPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ReturnDetail id={id} />;
}
