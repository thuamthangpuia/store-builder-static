import { AccountView } from '@/components/shop/AccountView';
import { DEMO_SHOPPER, isDemo } from '@/lib/demo';

export const metadata = { title: 'Account' };

export default async function AccountPage() {
  return (
    <div className="wrap">
      <AccountView demoShopper={(await isDemo()) ? DEMO_SHOPPER : undefined} />
    </div>
  );
}
