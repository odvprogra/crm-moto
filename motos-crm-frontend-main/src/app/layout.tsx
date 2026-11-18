import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import { Suspense } from 'react';
import { AppShell } from '@/components/layout/app-shell';
import { UnreadBadge } from '@/features/notifications/components/unread-badge';
import './globals.css';

const inter = Inter({ variable: '--font-inter', subsets: ['latin'] });

export const metadata: Metadata = {
  title: { default: 'MotoFlow', template: '%s · MotoFlow' },
  description: 'Ventas, taller, repuestos e historial de mantenimiento en una sola plataforma',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="es" className={`${inter.variable} h-full antialiased`}>
      <body className="min-h-full font-sans">
        <AppShell
          badges={{
            '/notificaciones': (
              <Suspense fallback={null}>
                <UnreadBadge />
              </Suspense>
            ),
          }}
        >
          {children}
        </AppShell>
      </body>
    </html>
  );
}
