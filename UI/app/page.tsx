'use client';

import { Fragment, useEffect, useState, ChangeEvent } from 'react';

interface CmykPlates {
  cyan: string;
  magenta: string;
  yellow: string;
  black: string;
}

interface ProfileOption {
  id: string;
  name: string;
}

interface UploadedImage {
  id: string;
  file: File;
  previewUrl: string;
  status: string;
  isLoading: boolean;
  plates: CmykPlates | null;
}

async function fetchProfiles(): Promise<ProfileOption[]> {
  const response = await fetch('/api/profiles');
  const data = (await response.json()) as {
    profiles?: ProfileOption[];
    error?: string;
  };

  if (!response.ok) {
    throw new Error(data.error || 'Could not load ICC profiles.');
  }

  return data.profiles ?? [];
}

export default function Home() {
  const [activeTab, setActiveTab] = useState<'upload' | 'preview'>('preview');
  const [images, setImages] = useState<UploadedImage[]>([]);
  const [profiles, setProfiles] = useState<ProfileOption[]>([]);
  const [profileStatus, setProfileStatus] = useState('');
  const [separationImageId, setSeparationImageId] = useState<string | null>(null);
  const [selectedProfileId, setSelectedProfileId] = useState('');
  const [displayMode, setDisplayMode] = useState<'color' | 'grayscale'>('color');

  const selectedImage = images.find(
    (image) => image.id === separationImageId
  );

  useEffect(() => {
    let isMounted = true;
  
    async function loadUploadedImages() {
      const response = await fetch('/api/images');
      const data = (await response.json()) as {
        images?: { id: string; name: string; url: string }[];
        error?: string;
      };
  
      if (!response.ok) {
        throw new Error(data.error || 'Could not load uploaded images.');
      }
  
      const loadedImages = await Promise.all(
        (data.images ?? []).map(async (image) => {
          const imageResponse = await fetch(image.url);
          if (!imageResponse.ok) {
            throw new Error(`Could not load ${image.name}.`);
          }
  
          const blob = await imageResponse.blob();
  
          return {
            id: image.id,
            file: new File([blob], image.name, { type: blob.type }),
            previewUrl: image.url,
            status: '',
            isLoading: false,
            plates: null,
          };
        })
      );
  
      if (isMounted) setImages(loadedImages);
    }
  
    loadUploadedImages().catch((error: unknown) => {
      if (isMounted) {
        setProfileStatus(
          error instanceof Error ? error.message : 'Could not load uploaded images.'
        );
      }
    });
  
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    let isMounted = true;

    fetchProfiles()
      .then((loadedProfiles) => {
        if (isMounted) setProfiles(loadedProfiles);
      })
      .catch((error: unknown) => {
        if (isMounted) {
          setProfileStatus(
            error instanceof Error ? error.message : 'Could not load profiles.'
          );
        }
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const handleImageChange = (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.currentTarget.files ?? []);
    event.currentTarget.value = '';

    if (files.length === 0) return;

    setImages((current) => [
      ...current,
      ...files.map((file) => ({
        id: crypto.randomUUID(),
        file,
        previewUrl: URL.createObjectURL(file),
        status: '',
        isLoading: false,
        plates: null,
      })),
    ]);
  };

  const handleProfileUpload = async (
    event: ChangeEvent<HTMLInputElement>
  ) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;

    setProfileStatus(`Uploading ${file.name}...`);

    const formData = new FormData();
    formData.append('profile', file);

    try {
      const response = await fetch('/api/profiles', {
        method: 'POST',
        body: formData,
      });
      const data = (await response.json()) as { error?: string };

      if (!response.ok) {
        throw new Error(data.error || 'Profile upload failed.');
      }

      setProfiles(await fetchProfiles());
      setProfileStatus(`${file.name} uploaded.`);
    } catch (error) {
      setProfileStatus(
        error instanceof Error ? error.message : 'Profile upload failed.'
      );
    } finally {
      input.value = '';
    }
  };

  const updateImage = (
    id: string,
    update: (image: UploadedImage) => UploadedImage
  ) => {
    setImages((current) =>
      current.map((image) => (image.id === id ? update(image) : image))
    );
  };

  const handleRemoveImage = (id: string) => {
    const image = images.find((item) => item.id === id);
    if (image) URL.revokeObjectURL(image.previewUrl);
    setImages((current) => current.filter((item) => item.id !== id));
  };

    const handleSeparation = async (
      id: string,
      profileId: string,
      displayMode: 'color' | 'grayscale'
    ): Promise<boolean> => {
      const image = images.find((item) => item.id === id);
      if (!image) return false;
  
    updateImage(id, (item) => ({
      ...item,
      isLoading: true,
      status: 'Separating...',
      plates: null,
    }));
  
    const formData = new FormData();
    formData.append('file', image.file);
  
    if (profileId) {
      formData.append('profile', profileId);
    }

    formData.append('displayMode', displayMode);
  
    try {
      const response = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });
  
      const data = (await response.json()) as {
        error?: string;
        plates?: CmykPlates;
      };
  
      if (!response.ok) {
        throw new Error(data.error || 'Separation failed.');
      }
  
      const plates = data.plates;
      if (!plates) {
        throw new Error('The server did not return separated plates.');
      }
  
      updateImage(id, (item) => ({
        ...item,
        plates,
        status: 'Separation completed.',
      }));
  
      return true;
    } catch (error) {
      updateImage(id, (item) => ({
        ...item,
        status: error instanceof Error ? error.message : 'Separation failed.',
      }));
  
      return false;
    } finally {
      updateImage(id, (item) => ({ ...item, isLoading: false }));
    }
  };

  const openSeparationDialog = (id: string) => {
    setSelectedProfileId('');
    setSeparationImageId(id);
  };

  const confirmSeparation = async () => {
    if (!separationImageId) return;

    await handleSeparation(separationImageId, selectedProfileId, displayMode);
  };

  const plateItems = (plates: CmykPlates) => [
    { label: 'Cyan (C)', url: plates.cyan },
    { label: 'Magenta (M)', url: plates.magenta },
    { label: 'Yellow (Y)', url: plates.yellow },
    { label: 'Black (K)', url: plates.black },
  ];

  return (
    <main className="min-h-screen bg-gray-50 p-4 py-10">
      <div className="mx-auto w-full max-w-6xl">
        <div role="tablist" aria-label="Image workspace" className="mb-6 flex border-b">
          {(['upload', 'preview'] as const).map((tab) => (
            <button
              key={tab}
              id={`${tab}-tab`}
              type="button"
              role="tab"
              aria-selected={activeTab === tab}
              aria-controls={`${tab}-panel`}
              onClick={() => setActiveTab(tab)}
              className={`border-b-2 px-5 py-3 text-sm font-medium ${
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
          className="space-y-6"
        >
          <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
            <h1 className="mb-1 text-lg font-semibold text-gray-900">
              Upload pictures
            </h1>
            <p className="mb-4 text-sm text-gray-500">
              Select one or more images to add them to the Preview tab.
            </p>
            <input
              type="file"
              accept="image/*"
              multiple
              onChange={handleImageChange}
              className="block w-full text-sm text-gray-700"
            />
          </div>

          <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
            <h2 className="mb-1 text-base font-semibold text-gray-900">
              ICC profiles
            </h2>
            <p className="mb-4 text-sm text-gray-500">
              Upload CMYK ICC profiles (.icc or .icm) for the image dropdowns.
            </p>
            <input
              type="file"
              accept=".icc,.icm"
              onChange={handleProfileUpload}
              className="block w-full text-sm text-gray-700"
            />
            {profileStatus && (
              <p className="mt-3 text-sm text-gray-600">{profileStatus}</p>
            )}
          </div>
        </section>

        <section
          id="preview-panel"
          role="tabpanel"
          aria-labelledby="preview-tab"
          hidden={activeTab !== 'preview'}
          className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm"
        >
          <h2 className="mb-4 text-base font-semibold text-gray-900">
            Uploaded pictures
          </h2>

          {images.length === 0 ? (
            <p className="text-sm text-gray-500">
              Upload pictures to see them here.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead>
                  <tr className="border-b text-gray-600">
                    <th className="p-3">Name</th>
                    <th className="p-3">Picture preview</th>
                    <th className="p-3">Separation</th>
                  </tr>
                </thead>
                <tbody>
                  {images.map((image) => (
                    <Fragment key={image.id}>
                      <tr className="border-b align-top">
                        <td className="max-w-56 p-3">
                          <p className="break-words font-medium text-gray-900">
                            {image.file.name}
                          </p>
                          <button
                            type="button"
                            onClick={() => handleRemoveImage(image.id)}
                            className="mt-2 text-xs text-red-600 hover:underline"
                          >
                            Remove
                          </button>
                        </td>
                        <td className="p-3">
                          <img
                            src={image.previewUrl}
                            alt={`Preview of ${image.file.name}`}
                            className="h-28 w-40 rounded border border-gray-200 bg-gray-50 object-contain"
                          />
                        </td>
                        <td className="p-3">
                          <button
                            type="button"
                            onClick={() => openSeparationDialog(image.id)}
                            disabled={image.isLoading}
                            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-gray-300"
                          >
                            {image.isLoading ? 'Processing...' : 'Make separation'}
                          </button>
                          {image.status && (
                            <p className="mt-2 max-w-48 text-xs text-gray-600">
                              {image.status}
                            </p>
                          )}
                        </td>
                      </tr>

                    </Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
        {selectedImage && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="separation-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
        >
          <div className="max-h-[95vh] w-full max-w-screen-2xl overflow-y-auto rounded-xl bg-white p-5 shadow-xl">
            <h2
              id="separation-dialog-title"
              className="mb-4 text-lg font-semibold text-gray-900"
            >
              Prepare separation
            </h2>
      
            <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
              <div className="flex min-h-[50vh] items-center justify-center rounded-lg bg-gray-100 p-3">
                <img
                  src={selectedImage.previewUrl}
                  alt={`Preview of ${selectedImage.file.name}`}
                  className="max-h-[75vh] max-w-full object-contain"
                />
              </div>
      
              <div className="space-y-4">
                <p className="break-words text-sm font-medium text-gray-700">
                  {selectedImage.file.name}
                </p>
      
                <label
                  htmlFor="separation-profile"
                  className="block text-sm font-medium text-gray-700"
                >
                  ICC profile
                </label>
                <select
                  id="separation-profile"
                  value={selectedProfileId}
                  onChange={(event) => setSelectedProfileId(event.target.value)}
                  className="w-full rounded-md border border-gray-300 bg-white p-2"
                >
                  <option value="">Standard CMYK</option>
                  {profiles.map((profile) => (
                    <option key={profile.id} value={profile.id}>
                      {profile.name}
                    </option>
                  ))}
                </select>

                <label
                  htmlFor="separation-display-mode"
                  className="block text-sm font-medium text-gray-700"
                >
                  Separation display
                </label>
                <select
                  id="separation-display-mode"
                  value={displayMode}
                  onChange={(event) =>
                    setDisplayMode(event.target.value as 'color' | 'grayscale')
                  }
                  className="w-full rounded-md border border-gray-300 bg-white p-2"
                >
                  <option value="color">Colors</option>
                  <option value="grayscale">Grayscale</option>
                </select>
      
                {selectedImage.status && (
                  <p className="text-sm text-gray-600">{selectedImage.status}</p>
                )}
      
                <div className="flex gap-3">
                  <button
                    type="button"
                    disabled={selectedImage.isLoading}
                    onClick={() => setSeparationImageId(null)}
                    className="rounded-lg border border-gray-300 px-4 py-2 text-sm disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={selectedImage.isLoading}
                    onClick={() => void confirmSeparation()}
                    className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-gray-300"
                  >
                    {selectedImage.isLoading ? 'Separating...' : 'Confirm'}
                  </button>
                </div>
              </div>
            </div>
              {selectedImage.plates && (
            <div className="mt-6 border-t pt-6">
              <h3 className="mb-4 text-base font-semibold text-gray-900">
                Separated CMYK plates
              </h3>
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                {plateItems(selectedImage.plates).map((plate) => (
                  <div key={plate.label} className="rounded border border-gray-200 p-2">
                    <p className="mb-2 text-xs font-medium">{plate.label}</p>
                    <img
                      src={plate.url}
                      alt={plate.label}
                      className="h-28 w-full bg-gray-50 object-contain"
                    />
                    <a
                      href={plate.url}
                      download
                      className="mt-2 inline-block text-xs text-blue-600 hover:underline"
                    >
                      Download PNG
                    </a>
                  </div>
                ))}
              </div>
            </div>
          )}
          </div>
        </div>
      )}
    </main>
  );
}