// app/page.tsx
'use client';

import { useState, ChangeEvent, FormEvent } from 'react';
import Header from '@/components/header';

export default function Home() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [status, setStatus] = useState<string>('');
  const [uploadedUrl, setUploadedUrl] = useState<string | null>(null);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setStatus('');
  };

  const handleClear = () => {
    setSelectedFile(null);
    setPreviewUrl(null);
    setStatus('');
  };

const handleSubmit = async (e: FormEvent) => {
  e.preventDefault();
  if (!selectedFile) return;

  setStatus('Uploading...');
  setUploadedUrl(null);

  const formData = new FormData();
  formData.append('file', selectedFile);

  try {
    const res = await fetch('/api/upload', {
      method: 'POST',
      body: formData,
    });

    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.error || 'Upload failed');
    }

    setStatus('Picture uploaded successfully!');
    setUploadedUrl(data.url);
  } catch (error) {
    setStatus(
      error instanceof Error ? error.message : 'Error uploading picture.'
    );
  }
};


  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <main className="flex-1 flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-sm border border-gray-200">
          <h1 className="text-lg font-semibold text-gray-900 mb-1">
            Upload a Picture
          </h1>
          <p className="text-sm text-gray-500 mb-6">
            Select a PNG, JPG, or WEBP image from your device.
          </p>

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* File Input Field */}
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
                      <span className="font-semibold text-blue-600">Click to upload</span> or drag and drop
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

            {/* File Details & Actions */}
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
              disabled={!selectedFile}
              className="w-full rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition"
            >
              Upload Picture
            </button>

            {status && (
              <p className="text-center text-sm font-medium text-green-600">
                {status}
              </p>
            )}
            {uploadedUrl && (
              <p className="text-center text-xs">
                <a
                  href={uploadedUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-blue-600 hover:underline"
                >
                  View uploaded image ({uploadedUrl})
                </a>
              </p>
            )}
          </form>
        </div>
      </main>
    </div>
  );
}
