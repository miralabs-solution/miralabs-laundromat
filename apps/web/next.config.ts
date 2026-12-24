import path from 'node:path';
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  output: 'standalone',
  outputFileTracingRoot: path.join(process.cwd(), '../..'),
  transpilePackages: [
    '@laundro/kernel',
    '@laundro/ports',
    '@laundro/db',
    '@laundro/mod-org',
    '@laundro/mod-asset',
    '@laundro/mod-ops',
    '@laundro/mod-finance',
    '@laundro/mod-docs',
    '@laundro/adapter-auth-supabase',
    '@laundro/adapter-storage-supabase',
    '@laundro/adapter-notify-telegram',
    '@laundro/adapter-eventbus-memory',
  ],
  webpack: (config) => {
    config.resolve.extensionAlias = {
      '.js': ['.ts', '.tsx', '.js'],
      '.jsx': ['.tsx', '.jsx'],
      '.mjs': ['.mts', '.mjs'],
    };
    return config;
  },
};

export default nextConfig;
