import { DemoBanner } from '@/components/demo/DemoBanner';

export const metadata = {
  title: { default: 'Dashboard', template: '%s · Store Builder' },
};

export default function DashboardRoot({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="dash">
      <DemoBanner />
      {children}
    </div>
  );
}
