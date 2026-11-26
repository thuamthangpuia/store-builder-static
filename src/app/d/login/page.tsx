import { LoginForm } from '@/components/dash/LoginForm';
import { DEMO_STAFF, isDemo } from '@/lib/demo';

export const metadata = { title: 'Log in' };

export default async function LoginPage() {
  return <LoginForm demoLogins={(await isDemo()) ? DEMO_STAFF : undefined} />;
}
