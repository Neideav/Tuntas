import { PHASE_PRODUCTION_BUILD } from 'next/constants.js';

/** @type {(phase: string) => import('next').NextConfig} */
const nextConfig = (phase) => ({
  reactStrictMode: true,
  poweredByHeader: false,
  compress: true,
  productionBrowserSourceMaps: false,
  typescript: {
    // Typecheck is verified locally and in CI; skip in production build to prevent OOM on 1GB VPS
    ignoreBuildErrors: true,
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
  experimental: {
    optimizePackageImports: ['lucide-react', 'date-fns', 'motion'],
    ...(phase === PHASE_PRODUCTION_BUILD ? { workerThreads: false, cpus: 1 } : {}),
  },
  async rewrites() {
    return [
      {
        source: '/api/:path*',
        destination: process.env.BACKEND_API_URL || 'http://127.0.0.1:8000/api/:path*',
      },
    ];
  },
});

export default nextConfig;
