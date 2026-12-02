// components/Header.tsx
import Link from 'next/link';
import { Outfit } from 'next/font/google';

const outfit = Outfit({
  subsets: ['latin'],
  weight: ['600'],
});

export default function Header() {
  return (
    <header className="w-full border-b border-gray-200 bg-white">
      <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-3">        
          <span className={`${outfit.className} text-2xl text-gray-900`}>
            <span className="relative z-10">pa</span>
            <span className="relative z-0 -ml-0.5">i</span>
            <span>wareprint</span>
          </span>
        </Link>
      </div>
    </header>
  );
}