import type { Metadata } from 'next';
import { Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';
import { AppProvider } from '@/context/AppContext';

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-jakarta',
});

export const metadata: Metadata = {
  title: 'Sarveshwari Winter Carnival — KOT & Billing',
  description: 'Live Kitchen Order Ticket & Billing system for Sarveshwari Winter Carnival.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={jakarta.variable}>
      <body className="antialiased selection:bg-[#C8102E] selection:text-white">
        <AppProvider>{children}</AppProvider>
      </body>
    </html>
  );
}
