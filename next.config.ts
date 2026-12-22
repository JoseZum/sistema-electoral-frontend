import type { NextConfig } from 'next';
import path from 'node:path';

const distDir = process.env.NEXT_DIST_DIR;
const skipBuildChecks = process.env.LIGHTHOUSE_SKIP_BUILD_CHECKS === '1';
const useLighthouseWorkerConfig = process.env.LIGHTHOUSE_FORCE_SINGLE_WORKER === '1';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  allowedDevOrigins: ['127.0.0.1', 'localhost'],
  ...(distDir ? { distDir } : {}),
  ...(useLighthouseWorkerConfig
    ? {
        experimental: {
          cpus: 1,
          workerThreads: true,
        },
      }
    : {}),
  ...(skipBuildChecks
    ? {
        typescript: { ignoreBuildErrors: true },
      }
    : {}),
  outputFileTracingRoot: path.resolve(__dirname),
  // SAMEORIGIN y no DENY: MSAL renueva la sesion en un iframe oculto que vuelve a este origen.
  headers: async () => [
    {
      source: '/:path*',
      headers: [
        { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
        { key: 'Content-Security-Policy', value: "frame-ancestors 'self'; base-uri 'self'" },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
      ],
    },
  ],
  webpack: (config) => {
    config.watchOptions = {
      poll: 1000,
      aggregateTimeout: 300,
    };
    return config;
  },
};

export default nextConfig;
