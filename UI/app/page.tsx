// app/page.tsx
'use client';

import { useState, ChangeEvent, FormEvent } from 'react';

interface CmykPlates {
  cyan: string;
  magenta: string;
  yellow: string;
  black: string;
}

export default function Home() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [status, setStatus] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [plates, setPlates] = useState<CmykPlates | null>(null);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setPlates(null);
    setStatus('');
  };

  const handleClear = () => {
    setSelectedFile(null);
    setPreviewUrl(null);
    setPlates(null);
    setStatus('');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedFile) return;

    setIsLoading(true);
    setStatus('Separating CMYK channels...');
    setPlates(null);

    const formData = new FormData();
    formData.append('file', selectedFile);

    try {
      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Separation failed');
      }

      setStatus('CMYK separation completed!');
      setPlates(data.plates);
    } catch (error) {
      setStatus(
        error instanceof Error ? error.message : 'Error processing image.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const plateItems = plates
    ? [
        { label: 'Cyan (C)', url: plates.cyan, badge: 'bg-cyan-500 text-white' },
        { label: 'Magenta (M)', url: plates.magenta, badge: 'bg-pink-600 text-white' },
        { label: 'Yellow (Y)', url: plates.yellow, badge: 'bg-yellow-400 text-gray-900' },
        { label: 'Key / Black (K)', url: plates.black, badge: 'bg-gray-900 text-white' },
      ]
    : [];

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">

      <main className="flex-1 flex flex-col items-center justify-center p-4 py-10 space-y-8">
        {/* Upload Card */}
        <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-sm border border-gray-200">
          <h1 className="text-lg font-semibold text-gray-900 mb-1">
            CMYK Colour Separation
          </h1>
          <p className="text-sm text-gray-500 mb-6">
            Upload an image to split it into Cyan, Magenta, Yellow, and Black plates.
          </p>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label
                htmlFor="picture-upload"
                className="flex flex-col items-center justify-center w-full h-48 border-2 border-dashed border-gray-300 rounded-lg cursor-pointer bg-gray-50 hover:bg-gray-100 transition overflow-hidden relative"
              >
                {previewUrl ? (
                  <img
                    src={previewUrl}
                    alt="Selected preview"
                    className="h-full w-full object-contain p-2"
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center pt-5 pb-6 text-center px-4">
                    <svg
                      className="w-8 h-8 mb-3 text-gray-400"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="2"
                        d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
                      />
                    </svg>
                    <p className="mb-1 text-sm text-gray-600">
                      <span className="font-semibold text-blue-600">
                        Click to upload
                      </span>{' '}
                      or drag and drop
                    </p>
                    <p className="text-xs text-gray-400">PNG, JPG, or WEBP</p>
                  </div>
                )}
                <input
                  id="picture-upload"
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
            </div>

            {selectedFile && (
              <div className="flex items-center justify-between text-xs text-gray-600 bg-gray-100 px-3 py-2 rounded-md">
                <span className="truncate max-w-[220px]">{selectedFile.name}</span>
                <button
                  type="button"
                  onClick={handleClear}
                  className="text-red-600 hover:underline font-medium"
                >
                  Remove
                </button>
              </div>
            )}

            <button
              type="submit"
              disabled={!selectedFile || isLoading}
              className="w-full rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition"
            >
              {isLoading ? 'Processing...' : 'Separate CMYK Plates'}
            </button>

            {status && (
              <p className="text-center text-sm font-medium text-green-600">
                {status}
              </p>
            )}
          </form>
        </div>

        {/* CMYK Plates Result Grid */}
        {plates && (
          <div className="w-full max-w-5xl rounded-xl bg-white p-6 shadow-sm border border-gray-200">
            <h2 className="text-base font-semibold text-gray-900 mb-4">
              Separated CMYK Plates
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {plateItems.map((plate) => (
                <div
                  key={plate.label}
                  className="border border-gray-200 rounded-lg p-3 flex flex-col items-center bg-gray-50"
                >
                  <span
                    className={`text-xs font-semibold px-2.5 py-0.5 rounded-full mb-3 ${plate.badge}`}
                  >
                    {plate.label}
                  </span>
                  <div className="w-full h-44 bg-white rounded border border-gray-200 flex items-center justify-center overflow-hidden mb-3">
                    <img
                      src={plate.url}
                      alt={plate.label}
                      className="max-h-full max-w-full object-contain"
                    />
                  </div>
                  <a
                    href={plate.url}
                    download
                    className="text-xs font-medium text-blue-600 hover:underline"
                  >
                    Download PNG
                  </a>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
