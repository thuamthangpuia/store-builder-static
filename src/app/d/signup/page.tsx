import Link from 'next/link';
import { SignupForm } from '@/components/dash/SignupForm';
import { isDemo } from '@/lib/demo';

export const metadata = { title: 'Create your store' };

export default async function SignupPage() {
  if (!(await isDemo())) return <SignupForm />;
  return (
    <div className="auth-wrap">
      <div className="card auth-card">
        <h1>Not available in the demo</h1>
        <p className="muted">
          Creating new stores is turned off here. Explore the demo stores
          instead: log in as a store owner, staff member or platform admin in
          one click.
        </p>
        <Link href="/login" className="btn btn-block">
          Go to log in
        </Link>
      </div>
    </div>
  );
}
