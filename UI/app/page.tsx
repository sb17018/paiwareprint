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
  const [activeTab, setActiveTab] = useState<'upload' | 'preview'>('upload');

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

      <main className="flex-1 flex flex-col items-center p-4 py-10">
        <div className="w-full max-w-5xl">
          <div
            role="tablist"
            aria-label="Image workspace"
            className="mb-6 flex border-b border-gray-200"
          >
            {(['upload', 'preview'] as const).map((tab) => (
              <button
                key={tab}
                id={`${tab}-tab`}
                type="button"
                role="tab"
                aria-selected={activeTab === tab}
                aria-controls={`${tab}-panel`}
                onClick={() => setActiveTab(tab)}
                className={`px-5 py-3 text-sm font-medium border-b-2 ${
                  activeTab === tab
                    ? 'border-blue-600 text-blue-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700'
                }`}
              >
                {tab === 'upload' ? 'Upload' : 'Preview'}
              </button>
            ))}
          </div>
      
          <section
            id="upload-panel"
            role="tabpanel"
            aria-labelledby="upload-tab"
            hidden={activeTab !== 'upload'}
          >
            <div className="mx-auto w-full max-w-md rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
              <h1 className="mb-1 text-lg font-semibold text-gray-900">
                CMYK Colour Separation
              </h1>
              <p className="mb-6 text-sm text-gray-500">
                Upload an image to split it into Cyan, Magenta, Yellow, and Black plates.
              </p>
            
              <form onSubmit={handleSubmit} className="space-y-5">
                <div>
                  <label
                    htmlFor="picture-upload"
                    className="flex h-48 w-full cursor-pointer flex-col items-center justify-center overflow-hidden rounded-lg border-2 border-dashed border-gray-300 bg-gray-50 text-center hover:bg-gray-100"
                  >
                    {previewUrl ? (
                      <img
                        src={previewUrl}
                        alt="Selected preview"
                        className="h-full w-full object-contain p-2"
                      />
                    ) : (
                      <span className="px-4 text-sm text-gray-600">
                        <span className="font-semibold text-blue-600">Click to upload</span>
                        {' '}or drag and drop
                        <span className="mt-1 block text-xs text-gray-400">
                          PNG, JPG, or WEBP
                        </span>
                      </span>
                    )}
                  </label>
            
                  <input
                    id="picture-upload"
                    type="file"
                    accept="image/*"
                    onChange={handleFileChange}
                    className="mt-3 block w-full text-sm text-gray-700"
                  />
                </div>
            
                {selectedFile && (
                  <div className="flex items-center justify-between rounded-md bg-gray-100 px-3 py-2 text-xs text-gray-600">
                    <span className="max-w-[220px] truncate">{selectedFile.name}</span>
                    <button
                      type="button"
                      onClick={handleClear}
                      className="font-medium text-red-600 hover:underline"
                    >
                      Remove
                    </button>
                  </div>
                )}
            
                <button
                  type="submit"
                  disabled={!selectedFile || isLoading}
                  className="w-full rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-gray-300"
                >
                  {isLoading ? 'Processing...' : 'Separate CMYK Plates'}
                </button>
            
                {status && (
                  <p className="text-center text-sm font-medium text-gray-600">{status}</p>
                )}
              </form>
            </div>
          </section>
      
          <section
            id="preview-panel"
            role="tabpanel"
            aria-labelledby="preview-tab"
            hidden={activeTab !== 'preview'}
            className="space-y-8"
          >
            {previewUrl ? (
              <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
                <h2 className="mb-4 text-base font-semibold text-gray-900">
                  Uploaded image
                </h2>
                <div className="flex min-h-64 items-center justify-center rounded-lg bg-gray-50 p-4">
                  <img
                    src={previewUrl}
                    alt={`Preview of ${selectedFile?.name ?? 'uploaded image'}`}
                    className="max-h-[32rem] max-w-full object-contain"
                  />
                </div>
                {selectedFile && (
                  <p className="mt-3 truncate text-sm text-gray-500">
                    {selectedFile.name}
                  </p>
                )}
              </div>
            ) : (
              <div className="rounded-xl border border-gray-200 bg-white p-8 text-center text-sm text-gray-500">
                Upload an image to see its preview here.
              </div>
            )}
      
            {/* Move the existing CMYK Plates Result Grid here */}
          </section>
        </div>
      </main>
    </div>
  );
}
