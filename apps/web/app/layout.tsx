import '@fontsource-variable/noto-sans-thai';
import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { Toaster } from 'sonner';
import { I18nProvider } from '@/lib/i18n/client';
import { getServerLocale } from '@/lib/i18n/server';
import './globals.css';

export const metadata: Metadata = {
  title: 'MiraLabs Laundry — Operations Console',
  description: 'Multi-tenant laundromat operations, asset maintenance, and finance platform.',
  applicationName: 'MiraLabs Laundry',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'MiraLabs Laundry',
  },
};

export const viewport: Viewport = {
  themeColor: '#2563EB',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default async function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  const locale = await getServerLocale();

  return (
    <html lang={locale}>
      <body className="min-h-dvh bg-background text-foreground antialiased">
        <I18nProvider initialLocale={locale}>
          {children}
          <Toaster position="top-center" richColors />
        </I18nProvider>
      </body>
    </html>
  );
}
