import 'server-only';
import { headers } from 'next/headers';
import { connection } from 'next/server';

/**
 * Demo mode (DEMO_MODE=true), read from the server's environment at request
 * time rather than baked in at build time, so one build serves the demo and a
 * normal install. Awaiting connection() keeps the calling page dynamic.
 */
export async function isDemo(): Promise<boolean> {
  await connection();
  return process.env.DEMO_MODE === 'true';
}

/*
 * The seeded demo accounts (apps/api/src/db/seed.ts). Their passwords are
 * public in demo mode; pages pass them to the browser only when isDemo().
 */
export type DemoLogin = {
  label: string;
  email: string;
  password: string;
  /** Where to land after signing in, if not the dashboard home. */
  to?: string;
};

export const DEMO_STAFF: DemoLogin[] = [
  {
    label: 'Store owner (Acme)',
    email: 'owner@acme.test',
    password: 'Owner@12345',
  },
  {
    label: 'Store owner (Kadam)',
    email: 'owner@kadam.test',
    password: 'Owner@12345',
  },
  { label: 'Staff (Acme)', email: 'staff@acme.test', password: 'Staff@12345' },
  {
    label: 'Platform admin',
    email: 'admin@platform.test',
    password: 'Admin@12345',
    // The admin has no store of its own; the all-stores page is the point.
    to: '/platform',
  },
];

export const DEMO_SHOPPER: DemoLogin = {
  label: 'Sign in as demo shopper',
  email: 'shopper@example.test',
  password: 'Shopper@123',
};

export const DASHBOARD_HOST = process.env.DASHBOARD_HOST ?? 'app.localhost';
export const ROOT_DOMAIN = process.env.ROOT_DOMAIN ?? 'localhost';

/** A URL on another of this app's hosts, on the current request's scheme and port. */
export async function siteUrl(hostname: string, path = '/'): Promise<string> {
  const h = await headers();
  const port = (h.get('host') ?? '').split(':')[1];
  const scheme = h.get('x-forwarded-proto') === 'https' ? 'https' : 'http';
  return `${scheme}://${hostname}${port ? `:${port}` : ''}${path}`;
}
