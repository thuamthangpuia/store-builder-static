import { CartView } from '@/components/shop/CartView';

export const metadata = { title: 'Cart' };

export default function CartPage() {
  return (
    <div className="wrap">
      <h1 className="page-title">Your cart</h1>
      <CartView />
    </div>
  );
}
