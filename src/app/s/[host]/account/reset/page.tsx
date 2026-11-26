import { ResetPasswordForm } from '@/components/shop/ResetPasswordForm';

export const metadata = { title: 'Set a new password' };

export default async function ResetPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  return (
    <div className="wrap">
      <ResetPasswordForm token={token ?? ''} />
    </div>
  );
}
