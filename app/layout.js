import './globals.css';
import { Bitter, Mukta } from 'next/font/google';
import { AuthProvider, Shell } from '@/components/Auth';
import { LangProvider } from '@/components/Lang';

const head = Bitter({ subsets: ['latin'], weight: ['800'], variable: '--f-head' });
const body = Mukta({ subsets: ['devanagari', 'latin'], weight: ['400', '600', '800'], variable: '--f-body' });

const base = process.env.NEXT_PUBLIC_BASE_PATH || '';
export const metadata = {
  title: 'सेफ़ लाइन', description: 'लाइनमैन के लिए शटडाउन जॉच सूची और Permit-to-Work',
  manifest: `${base}/manifest.webmanifest`, icons: { icon: `${base}/icons/icon-192.png` },
};
export const viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover' };

export default function RootLayout({ children }) {
  return (
    <html lang="hi">
      <body className={`${head.variable} ${body.variable}`}>
        <LangProvider><AuthProvider><Shell>{children}</Shell></AuthProvider></LangProvider>
      </body>
    </html>
  );
}
