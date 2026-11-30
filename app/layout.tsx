import type { Metadata, Viewport } from 'next';
import Script from 'next/script';
import './globals.css';
import { BRAND } from '@/lib/brand';
import { siteUrl } from '@/lib/util';
import { LocaleProvider } from '@/components/LocaleProvider';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: `${BRAND}: Global Digital Invitations for WhatsApp`, template: `%s | ${BRAND}` },
  description: 'Create and personalize stunning digital invitations in any language for weddings, birthdays, and milestones—and share them instantly worldwide.',
  alternates: {
    canonical: '/',
    languages: {
      'x-default': '/',
      en: '/',
    },
  },
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#7d1f3d' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const adClient = process.env.NEXT_PUBLIC_ADSENSE_CLIENT;
  return (
    <html lang="en" dir="ltr" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Baloo+2:wght@500;600&family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;1,400;1,500&family=Fredoka:wght@400;500;600&family=Jost:wght@300;400;500&family=Playfair+Display:ital,wght@0,400;0,500;1,400&family=Poppins:wght@300;400;600&family=Noto+Sans+Devanagari:wght@300;400;500;600&family=Noto+Serif+Devanagari:wght@400;500;600&display=swap"
        />
      </head>
      <body>
        <LocaleProvider>{children}</LocaleProvider>
        {adClient && (
          <Script async strategy="afterInteractive" src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${adClient}`} crossOrigin="anonymous" />
        )}
      </body>
    </html>
  );
}
