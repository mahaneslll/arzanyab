import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/vazirmatn/wght.css';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'),
  title: 'ارزان‌یاب | ارزان‌ترین قیمت از فروشگاه‌های ایرانی',
  description: 'اسم کالا را بنویسید؛ ارزان‌یاب قیمت را در ترب، دیجی‌کالا، ایمالز، باسلام و اسنپ‌شاپ می‌گردد و ارزان‌ترین را نشان می‌دهد.',
  applicationName: 'ارزان‌یاب',
  icons: { icon: '/icon.svg', apple: '/icon-192.png' },
  openGraph: {
    title: 'ارزان‌یاب',
    description: 'ارزان‌ترین قیمت هر کالا از فروشگاه‌های ایرانی، در یک جستجو',
    images: [{ url: '/og.png', width: 1200, height: 630 }],
    locale: 'fa_IR',
    type: 'website',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#F2F5F3' },
    { media: '(prefers-color-scheme: dark)', color: '#0E1A22' },
  ],
};

// Applies the saved theme before paint to avoid a flash.
const themeScript = `try{var t=localStorage.getItem('arzanyab:theme');if(t==='dark'||t==='light')document.documentElement.dataset.theme=t;}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fa" dir="rtl" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
