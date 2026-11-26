import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Store Builder',
  description: 'Online stores for small Indian businesses',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en-IN">
      <body>{children}</body>
    </html>
  );
}
