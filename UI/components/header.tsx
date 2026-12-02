// components/Header.tsx
import Link from 'next/link';
import Image from 'next/image';

export default function Header() {
  return (
    <header className="w-full border-b border-gray-200 bg-white">
      <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-3">
          {/* Replace '/logo.png' with your logo file inside the /public folder */}
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600 text-white font-bold">
            {/* If using an image file, uncomment below and remove the 'P' */}
            {/* <Image src="/logo.png" alt="App Logo" width={36} height={36} /> */}
            iA!
          </div>
          <span className="text-xl font-semibold tracking-tight text-gray-900">
            PA!WAREPRINT
          </span>
        </Link>
      </div>
    </header>
  );
}