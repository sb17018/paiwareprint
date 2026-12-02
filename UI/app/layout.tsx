import type { Metadata } from 'next';
import Header from '@/components/header';
import './globals.css';

export const metadata: Metadata = {
  title: 'PA!WAREPRINT - ai powered colour separator',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-gray-50 flex flex-col antialiased">
        <Header />
        <main className="flex-1 flex flex-col">{children}</main>
      </body>
    </html>
  );
}
