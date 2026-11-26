import { requireStore } from '@/lib/api-server';
import { CheckoutForm } from '@/components/shop/CheckoutForm';
import { isDemo } from '@/lib/demo';

export const metadata = { title: 'Checkout' };

export default async function CheckoutPage({
  params,
}: {
  params: Promise<{ host: string }>;
}) {
  const host = decodeURIComponent((await params).host);
  const store = await requireStore(host);
  return (
    <div className="wrap">
      <h1 className="page-title">Checkout</h1>
      <CheckoutForm
        acceptingOrders={store.acceptingOrders}
        sellerState={store.stateCode}
        prepaid={store.paymentProvider !== null}
        cod={store.cod.enabled}
        demo={await isDemo()}
      />
    </div>
  );
}
