import { isDemo } from '@/lib/demo';

/** The demo notice above the dashboard and every storefront (hidden in the site editor's preview). */
export async function DemoBanner() {
  if (!(await isDemo())) return null;
  return (
    <div className="demo-banner" role="note">
      Demo — payments are simulated and data resets every night.
    </div>
  );
}
