import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import './globals.css';

export const metadata: Metadata = {
  title: 'Laundromat Ops — MiraLabs',
  description: 'Multi-tenant laundromat operations, asset maintenance, and finance platform.',
  applicationName: 'Laundromat Ops',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Laundromat Ops',
  },
};

export const viewport: Viewport = {
  themeColor: '#0f172a',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="th">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">{children}</body>
    </html>
  );
}
