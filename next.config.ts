import type { NextConfig } from 'next';

// GitHub Pages serves a project site under /<repo>; set NEXT_PUBLIC_BASE_PATH
// to that (e.g. /store-builder-demo) when building for it. Empty for a root.
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? '';

const nextConfig: NextConfig = {
  output: 'export',
  basePath,
  // Every page as <path>/index.html, so static hosts serve /store/ as is.
  trailingSlash: true,
  poweredByHeader: false,
};

export default nextConfig;
