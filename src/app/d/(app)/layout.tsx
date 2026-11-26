import { DashShell } from '@/components/dash/DashShell';
import { isDemo } from '@/lib/demo';

// The overview's title (every other page sets its own, under the template).
export const metadata = {
  title: {
    absolute: 'Overview · Store Builder',
    template: '%s · Store Builder',
  },
};

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <DashShell demo={await isDemo()}>{children}</DashShell>;
}
