import { DashShell } from '@/components/dash/DashShell';

// The overview's title (every other page sets its own, under the template).
export const metadata = {
  title: {
    absolute: 'Overview · Store Builder',
    template: '%s · Store Builder',
  },
};

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return <DashShell demo>{children}</DashShell>;
}
