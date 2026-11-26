import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Store hosts like acme.localhost reach the dev server; allow them for dev assets and HMR.
  allowedDevOrigins: ['*.localhost', 'app.localhost'],
};

export default nextConfig;
