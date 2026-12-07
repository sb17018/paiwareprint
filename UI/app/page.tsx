'use client';

import { useEffect, useState, type ChangeEvent } from 'react';

type PlateKey = 'cyan' | 'magenta' | 'yellow' | 'black';
type DotShape = 'round' | 'ellipse' | 'line';
type DisplayMode = 'color' | 'grayscale';

interface CmykPlates {
  composite: string;
  cyan: string;
  magenta: string;
  yellow: string;
  black: string;
}

type PreRipPlates = Record<PlateKey, string>;

interface RipSettings {
  printWidthInches: number;
  outputDpi: number;
  screenFrequencyLpi: number;
  dotShape: DotShape;
  totalInkLimitPercent: number;
  angles: Record<PlateKey, number>;
}

interface ProfileOption {
  id: string;
  name: string;
}

interface ImageEntry {
  id: string;
  name: string;
  file: File;
  previewUrl: string;
  storedName: string | null;
  status: string;
  isLoading: boolean;
  isPreviewLoading: boolean;
  previewPlates: PreRipPlates | null;
  plates: CmykPlates | null;
}

interface PendingUpload {
  id: string;
  file: File;
  previewUrl: string;
}

const defaultRipSettings: RipSettings = {
  printWidthInches: 10,
  outputDpi: 300,
  screenFrequencyLpi: 45,
  dotShape: 'ellipse',
  totalInkLimitPercent: 280,
  angles: { cyan: 15, magenta: 75, yellow: 0, black: 45 },
};

const plateDetails: { key: PlateKey; label: string; shortLabel: string }[] = [
  { key: 'cyan', label: 'Cyan', shortLabel: 'C' },
  { key: 'magenta', label: 'Magenta', shortLabel: 'M' },
  { key: 'yellow', label: 'Yellow', shortLabel: 'Y' },
  { key: 'black', label: 'Black', shortLabel: 'K' },
];

export default function Home() {
  const [activeTab, setActiveTab] = useState<'upload' | 'preview'>('upload');
  const [images, setImages] = useState<ImageEntry[]>([]);
  const [profiles, setProfiles] = useState<ProfileOption[]>([]);
  const [separationImageId, setSeparationImageId] = useState<string | null>(null);
  const [selectedProfileId, setSelectedProfileId] = useState('');
  const [displayMode, setDisplayMode] = useState<DisplayMode>('color');
  const [showActualSize, setShowActualSize] = useState(false);
  const [visibleChannels, setVisibleChannels] = useState<Record<PlateKey, boolean>>({
    cyan: true,
    magenta: true,
    yellow: true,
    black: true,
  });
  const [ripSettings, setRipSettings] = useState<RipSettings>(defaultRipSettings);
  const [imageStatus, setImageStatus] = useState('');
  const [profileStatus, setProfileStatus] = useState('');
  const [isDownloadingSeparation, setIsDownloadingSeparation] = useState(false);
  const [downloadStatus, setDownloadStatus] = useState('');

  const selectedImage = images.find((image) => image.id === separationImageId);

  const [pendingUploads, setPendingUploads] = useState<PendingUpload[]>([]);
  const [isUploadingImages, setIsUploadingImages] = useState(false);
  const [uploadStatus, setUploadStatus] = useState('');

  const [actualImageWidthPx, setActualImageWidthPx] = useState<number | null>(null);

  useEffect(() => {
    let active = true;

    async function loadImages() {
      const response = await fetch('/api/images');
      const data = (await response.json()) as {
        images?: { id: string; name: string; url: string }[];
        error?: string;
      };
      if (!response.ok) throw new Error(data.error || 'Could not load uploaded images.');

      const loadedImages = await Promise.all(
        (data.images ?? []).map(async (image) => {
          const imageResponse = await fetch(image.url);
          if (!imageResponse.ok) throw new Error(`Could not load ${image.name}.`);
          const blob = await imageResponse.blob();
          return {
            id: image.id,
            name: image.name,
            file: new File([blob], image.name, { type: blob.type }),
            previewUrl: image.url,
            storedName: image.id,
            status: '',
            isLoading: false,
            isPreviewLoading: false,
            previewPlates: null,
            plates: null,
          };
        })
      );

      if (active) setImages(loadedImages);
    }

    async function loadProfiles() {
      const response = await fetch('/api/profiles');
      const data = (await response.json()) as {
        profiles?: ProfileOption[];
        error?: string;
      };
      if (!response.ok) throw new Error(data.error || 'Could not load ICC profiles.');
      if (active) setProfiles(data.profiles ?? []);
    }

    loadImages().catch((error: unknown) => {
      if (active) {
        setImageStatus(error instanceof Error ? error.message : 'Could not load uploaded images.');
      }
    });
    loadProfiles().catch((error: unknown) => {
      if (active) {
        setProfileStatus(error instanceof Error ? error.message : 'Could not load ICC profiles.');
      }
    });

    return () => {
      active = false;
    };
  }, []);

  const handleImageChange = (event: ChangeEvent<HTMLInputElement>) => {
  const files = Array.from(event.currentTarget.files ?? []);
  event.currentTarget.value = '';
  if (files.length === 0) return;

  setPendingUploads((current) => [
    ...current,
    ...files.map((file) => ({
      id: crypto.randomUUID(),
      file,
      previewUrl: URL.createObjectURL(file),
    })),
  ]);
  setUploadStatus('');
};

const handleRemovePendingUpload = (id: string) => {
  setPendingUploads((current) => {
    const removed = current.find((item) => item.id === id);
    if (removed) URL.revokeObjectURL(removed.previewUrl);
    return current.filter((item) => item.id !== id);
  });
};

const handleUploadImages = async () => {
  if (pendingUploads.length === 0 || isUploadingImages) return;

  setIsUploadingImages(true);
  setUploadStatus('');

  const uploadedImages: ImageEntry[] = [];
  const failedUploads: PendingUpload[] = [];
  const errors: string[] = [];
  const uploadedPreviewUrls: string[] = [];

  try {
    for (const pending of pendingUploads) {
      try {
        const formData = new FormData();
        formData.append('file', pending.file);

        const response = await fetch('/api/images', {
          method: 'POST',
          body: formData,
        });
        const data = (await response.json()) as {
          image?: { id: string; name: string; url: string };
          error?: string;
        };

        if (!response.ok || !data.image) {
          throw new Error(data.error || 'Upload failed.');
        }

        uploadedImages.push({
          id: data.image.id,
          name: data.image.name,
          file: pending.file,
          previewUrl: data.image.url,
          storedName: data.image.id,
          status: '',
          isLoading: false,
          isPreviewLoading: false,
          previewPlates: null,
          plates: null,
        });
        uploadedPreviewUrls.push(pending.previewUrl);
      } catch (error) {
        failedUploads.push(pending);
        errors.push(
          `${pending.file.name}: ${
            error instanceof Error ? error.message : 'Upload failed.'
          }`
        );
      }
    }

    if (uploadedImages.length > 0) {
      setImages((current) => [...current, ...uploadedImages]);
      setActiveTab('preview');
    }

    uploadedPreviewUrls.forEach((url) => URL.revokeObjectURL(url));
    setPendingUploads(failedUploads);
    setUploadStatus(
      errors.length > 0
        ? errors.join(' ')
        : `Uploaded ${uploadedImages.length} image${uploadedImages.length === 1 ? '' : 's'}.`
    );
  } finally {
    setIsUploadingImages(false);
  }
};

  const handleProfileUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const profile = input.files?.[0];
    if (!profile) return;

    setProfileStatus(`Uploading ${profile.name}...`);
    const formData = new FormData();
    formData.append('profile', profile);

    try {
      const response = await fetch('/api/profiles', { method: 'POST', body: formData });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error || 'Profile upload failed.');

      const profilesResponse = await fetch('/api/profiles');
      const profilesData = (await profilesResponse.json()) as {
        profiles?: ProfileOption[];
        error?: string;
      };
      if (!profilesResponse.ok) {
        throw new Error(profilesData.error || 'Could not refresh ICC profiles.');
      }
      setProfiles(profilesData.profiles ?? []);
      setProfileStatus(`${profile.name} uploaded.`);
    } catch (error) {
      setProfileStatus(error instanceof Error ? error.message : 'Profile upload failed.');
    } finally {
      input.value = '';
    }
  };

  const updateImage = (id: string, update: (image: ImageEntry) => ImageEntry) => {
    setImages((current) => current.map((image) => (image.id === id ? update(image) : image)));
  };

  const generatePreRipPreview = async (
    image: ImageEntry,
    profileId: string
  ) => {
    updateImage(image.id, (current) => ({
      ...current,
      isPreviewLoading: true,
      previewPlates: null,
      status: 'Generating pre-RIP separations...',
    }));

    const formData = new FormData();
    if (image.storedName) {
      formData.append('storedName', image.storedName);
    } else {
      formData.append('file', image.file);
    }
    if (profileId) formData.append('profile', profileId);
    formData.append('displayMode', 'color');
    formData.append('ripSettings', JSON.stringify(ripSettings));
    formData.append('mode', 'preview');

    try {
      const response = await fetch('/api/upload', { method: 'POST', body: formData });
      const data = (await response.json()) as {
        error?: string;
        originalName?: string;
        previewPlates?: PreRipPlates;
      };
      if (!response.ok) throw new Error(data.error || 'Could not create pre-RIP separations.');
      if (
        !data.previewPlates?.cyan ||
        !data.previewPlates.magenta ||
        !data.previewPlates.yellow ||
        !data.previewPlates.black
      ) {
        throw new Error('The server did not return all pre-RIP separations.');
      }

      updateImage(image.id, (current) => ({
        ...current,
        storedName: data.originalName ?? current.storedName,
        previewPlates: data.previewPlates ?? null,
        status: 'Pre-RIP separations ready.',
      }));
    } catch (error) {
      updateImage(image.id, (current) => ({
        ...current,
        previewPlates: null,
        status: error instanceof Error ? error.message : 'Could not create pre-RIP separations.',
      }));
    } finally {
      updateImage(image.id, (current) => ({ ...current, isPreviewLoading: false }));
    }
  };

  const invalidateCurrentResult = () => {
    if (!separationImageId) return;
    updateImage(separationImageId, (image) => ({
      ...image,
      plates: null,
      status: 'Settings changed. RIP again to refresh the plates.',
    }));
  };

  const handleRip = async () => {
    if (!selectedImage) return;

    updateImage(selectedImage.id, (image) => ({
      ...image,
      isLoading: true,
      status: 'RIP in progress...',
    }));

    const formData = new FormData();
    if (selectedImage.storedName) {
      formData.append('storedName', selectedImage.storedName);
    } else {
      formData.append('file', selectedImage.file);
    }
    if (selectedProfileId) formData.append('profile', selectedProfileId);
    formData.append('displayMode', 'color');
    formData.append('ripSettings', JSON.stringify(ripSettings));
    formData.append('mode', 'rip');

    try {
      const response = await fetch('/api/upload', { method: 'POST', body: formData });
      const data = (await response.json()) as {
        error?: string;
        originalName?: string;
        plates?: CmykPlates;
      };
      if (!response.ok) throw new Error(data.error || 'RIP failed.');
      if (!data.plates?.composite) throw new Error('The server did not return RIP plates.');

      updateImage(selectedImage.id, (image) => ({
        ...image,
        storedName: data.originalName ?? image.storedName,
        plates: data.plates ?? null,
        status: 'RIP complete.',
      }));
    } catch (error) {
      updateImage(selectedImage.id, (image) => ({
        ...image,
        plates: null,
        status: error instanceof Error ? error.message : 'RIP failed.',
      }));
    } finally {
      updateImage(selectedImage.id, (image) => ({ ...image, isLoading: false }));
    }
  };

  const handleDownloadSeparation = async () => {
    if (!selectedImage || displayMode !== 'grayscale') return;

    const checkedPlates = plateDetails.filter(({ key }) => visibleChannels[key]);
    if (checkedPlates.length === 0) return;

    setIsDownloadingSeparation(true);
    setDownloadStatus('');

    try {
      const { PDFDocument } = await import('pdf-lib');
      const pdf = await PDFDocument.create();
      const pageWidth = 595.28;
      const pageHeight = 841.89;

      for (const plate of checkedPlates) {
        const plateUrl =
          selectedImage.plates?.[plate.key] ??
          selectedImage.previewPlates?.[plate.key];
        if (!plateUrl) {
          throw new Error(`${plate.label} separation is not available.`);
        }

        const response = await fetch(plateUrl);
        if (!response.ok) {
          throw new Error(`Could not load the ${plate.label} separation.`);
        }

        const bitmap = await createImageBitmap(await response.blob());
        let grayscalePng: Uint8Array;
        try {
          const canvas = document.createElement('canvas');
          canvas.width = bitmap.width;
          canvas.height = bitmap.height;
          const context = canvas.getContext('2d', { willReadFrequently: true });
          if (!context) throw new Error('Could not prepare the separation image.');

          context.drawImage(bitmap, 0, 0);
          const imageData = context.getImageData(0, 0, bitmap.width, bitmap.height);
          for (let index = 0; index < imageData.data.length; index += 4) {
            const gray = Math.round(
              imageData.data[index] * 0.2126 +
                imageData.data[index + 1] * 0.7152 +
                imageData.data[index + 2] * 0.0722
            );
            imageData.data[index] = gray;
            imageData.data[index + 1] = gray;
            imageData.data[index + 2] = gray;
          }
          context.putImageData(imageData, 0, 0);

          const pngBlob = await new Promise<Blob>((resolve, reject) => {
            canvas.toBlob((blob) => {
              if (blob) resolve(blob);
              else reject(new Error(`Could not encode the ${plate.label} separation.`));
            }, 'image/png');
          });
          grayscalePng = new Uint8Array(await pngBlob.arrayBuffer());
        } finally {
          bitmap.close();
        }

        const embeddedImage = await pdf.embedPng(grayscalePng);
        const page = pdf.addPage([pageWidth, pageHeight]);
        const margin = 36;
        const headerHeight = 56;
        const availableWidth = pageWidth - margin * 2;
        const availableHeight = pageHeight - margin * 2 - headerHeight;
        const scale = Math.min(
          availableWidth / embeddedImage.width,
          availableHeight / embeddedImage.height
        );
        const imageWidth = embeddedImage.width * scale;
        const imageHeight = embeddedImage.height * scale;

        page.drawText(`${plate.label} (${plate.shortLabel})`, {
          x: margin,
          y: pageHeight - margin - 18,
          size: 16,
        });
        page.drawImage(embeddedImage, {
          x: (pageWidth - imageWidth) / 2,
          y: margin + (availableHeight - imageHeight) / 2,
          width: imageWidth,
          height: imageHeight,
        });
      }

      const pdfBytes = await pdf.save();
      const pdfBuffer = new ArrayBuffer(pdfBytes.byteLength);
      new Uint8Array(pdfBuffer).set(pdfBytes);
      const downloadUrl = URL.createObjectURL(
        new Blob([pdfBuffer], { type: 'application/pdf' })
      );
      const link = document.createElement('a');
      link.href = downloadUrl;
      const baseName =
        selectedImage.name.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9._-]/g, '_') ||
        'image';
      link.download = `${baseName}-separations.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
      setDownloadStatus('PDF downloaded.');
    } catch (error) {
      setDownloadStatus(
        error instanceof Error ? error.message : 'Could not create the separation PDF.'
      );
    } finally {
      setIsDownloadingSeparation(false);
    }
  };

  const changeRipSettings = (update: (current: RipSettings) => RipSettings) => {
    setRipSettings(update);
    invalidateCurrentResult();
  };

  const changeDisplayMode = (mode: DisplayMode) => {
    setDisplayMode(mode);
  };

  const changeProfile = (profileId: string) => {
    setSelectedProfileId(profileId);
    invalidateCurrentResult();
    if (selectedImage) void generatePreRipPreview(selectedImage, profileId);
  };

  const openRipDialog = (image: ImageEntry) => {
    setActualImageWidthPx(null);
    setSelectedProfileId('');
    setVisibleChannels({ cyan: true, magenta: true, yellow: true, black: true });
    setShowActualSize(false);
    setDownloadStatus('');
    setSeparationImageId(image.id);
    void generatePreRipPreview(image, '');
  };

  return (
    <div className="flex-1 px-4 py-8 sm:px-6">
      <div className="mx-auto w-full max-w-5xl">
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
  <h1 className="mb-1 text-lg font-semibold text-gray-900">Upload pictures</h1>
  <p className="mb-4 text-sm text-gray-500">
    Choose images to preview them. Click Upload images when you are ready to add them to Preview.
  </p>

  <label htmlFor="picture-upload" className="mb-2 block text-sm font-medium text-gray-700">
    Image files
  </label>
  <input
    id="picture-upload"
    type="file"
    accept="image/*"
    multiple
    onChange={handleImageChange}
    disabled={isUploadingImages}
    className="block w-full text-sm text-gray-700 file:mr-4 file:rounded-md file:border-0 file:bg-blue-50 file:px-4 file:py-2 file:font-medium file:text-blue-700 hover:file:bg-blue-100"
  />

  {pendingUploads.length > 0 && (
    <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {pendingUploads.map((pending) => (
        <div key={pending.id} className="rounded-lg border border-gray-200 p-3">
          <img
            src={pending.previewUrl}
            alt={`Preview of ${pending.file.name}`}
            className="h-40 w-full rounded bg-gray-50 object-contain"
          />
          <div className="mt-2 flex items-center justify-between gap-3">
            <span className="truncate text-sm text-gray-700">{pending.file.name}</span>
            <button
              type="button"
              disabled={isUploadingImages}
              onClick={() => handleRemovePendingUpload(pending.id)}
              className="shrink-0 text-sm text-red-600 hover:underline disabled:opacity-50"
            >
              Remove
            </button>
          </div>
        </div>
      ))}
    </div>
  )}

  <button
    type="button"
    disabled={pendingUploads.length === 0 || isUploadingImages}
    onClick={() => void handleUploadImages()}
    className="mt-5 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-gray-300"
  >
    {isUploadingImages ? 'Uploading...' : 'Upload images'}
  </button>

  {uploadStatus && (
    <p role="status" className="mt-3 text-sm text-gray-600">
      {uploadStatus}
    </p>
  )}
</div>
          <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
            <h2 className="mb-1 text-base font-semibold text-gray-900">ICC profiles</h2>
            <p className="mb-4 text-sm text-gray-500">
              Upload a CMYK ICC profile (.icc or .icm) to make it available in the RIP settings.
            </p>
            <input
              type="file"
              accept=".icc,.icm"
              onChange={handleProfileUpload}
              className="block w-full text-sm text-gray-700 file:mr-4 file:rounded-md file:border-0 file:bg-gray-100 file:px-4 file:py-2 file:font-medium file:text-gray-700 hover:file:bg-gray-200"
            />
            {profileStatus && <p className="mt-3 text-sm text-gray-600">{profileStatus}</p>}
          </div>
        </section>

        <section
          id="preview-panel"
          role="tabpanel"
          aria-labelledby="preview-tab"
          hidden={activeTab !== 'preview'}
          className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm"
        >
          <h2 className="mb-4 text-base font-semibold text-gray-900">Uploaded pictures</h2>
          {images.length === 0 ? (
            <p className="text-sm text-gray-500">Upload pictures to see them here.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead>
                  <tr className="border-b text-gray-600">
                    <th className="p-3">Name</th>
                    <th className="p-3">Picture preview</th>
                    <th className="p-3">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {images.map((image) => (
                    <tr key={image.id} className="border-b align-top">
                      <td className="max-w-56 break-words p-3 font-medium text-gray-900">
                        {image.name}
                        {image.status && (
                          <span className="mt-2 block text-xs font-normal text-gray-500">
                            {image.status}
                          </span>
                        )}
                      </td>
                      <td className="p-3">
                        <img
                          src={image.previewUrl}
                          alt={`Preview of ${image.name}`}
                          className="h-28 w-40 rounded border border-gray-200 bg-gray-50 object-contain"
                        />
                      </td>
                      <td className="p-3">
                        <button
                          type="button"
                          onClick={() => openRipDialog(image)}
                          className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
                        >
                          Open RIP
                        </button>
                      </td>
                    </tr>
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
          aria-labelledby="rip-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 sm:p-5"
        >
          <div className="max-h-[96vh] w-full max-w-screen-2xl overflow-y-auto rounded-xl bg-white p-4 shadow-xl sm:p-6">
            <div className="mb-4 flex items-start justify-between gap-4">
              <div>
                <h2 id="rip-dialog-title" className="text-lg font-semibold text-gray-900">
                  RIP settings
                </h2>
                <p className="mt-1 break-all text-sm text-gray-500">{selectedImage.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setSeparationImageId(null)}
                className="rounded-md border border-gray-300 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50"
              >
                Close
              </button>
            </div>

            <div
              role="img"
              aria-label={
                selectedImage.plates
                  ? 'RIP composite preview'
                  : selectedImage.previewPlates
                    ? 'Pre-RIP composite preview'
                    : `Preview of ${selectedImage.name}`
              }
              className="relative flex h-[45vh] min-h-[35vh] max-h-[58vh] items-center justify-center overflow-hidden rounded-lg bg-white p-3"
            >
{showActualSize ? (
  <div
    role="img"
    aria-label={`Original-size preview of ${selectedImage.name} on A4`}
    className="flex h-[70vh] items-start justify-center overflow-auto rounded-lg bg-gray-200 p-4"
  >
    <div className="relative flex aspect-[210/297] w-full max-w-[794px] shrink-0 items-center justify-center overflow-visible bg-white shadow">
      <img
        src={selectedImage.previewUrl}
        alt={`Original-size preview of ${selectedImage.name} on A4`}
        onLoad={(event) => setActualImageWidthPx(event.currentTarget.naturalWidth)}
  className="max-w-none object-contain"
  style={{
    width:
      actualImageWidthPx === null
        ? '0%'
        : `${(actualImageWidthPx / 300 / (210 / 25.4)) * 100}%`,
    height: 'auto',
  }}
      />
    </div>
  </div>
) : (
  <div
    role="img"
    aria-label={
      selectedImage.plates
        ? 'RIP composite preview'
        : selectedImage.previewPlates
          ? 'Pre-RIP composite preview'
          : `Preview of ${selectedImage.name}`
    }
    className="relative flex h-[45vh] min-h-[35vh] max-h-[58vh] items-center justify-center overflow-hidden rounded-lg bg-white p-3"
  >
    {selectedImage.plates || selectedImage.previewPlates ? (
      plateDetails.some(({ key }) => visibleChannels[key]) ? (
        plateDetails.map(({ key }) => {
          if (!visibleChannels[key]) return null;
          const plateUrl =
            selectedImage.plates?.[key] ?? selectedImage.previewPlates?.[key];

          return plateUrl ? (
            <img
              key={key}
              src={plateUrl}
              alt=""
              aria-hidden="true"
              className="absolute inset-0 h-full w-full object-contain mix-blend-multiply"
            />
          ) : null;
        })
      ) : (
        <span className="text-sm text-gray-500">
          All separation channels are hidden.
        </span>
      )
    ) : (
      <img
        src={selectedImage.previewUrl}
        alt={`Preview of ${selectedImage.name}`}
        className="max-h-full max-w-full object-contain"
      />
    )}
  </div>
)}
            </div>

            <label className="mt-3 flex items-center gap-2 text-sm text-gray-700">
  <input
    type="checkbox"
    checked={showActualSize}
    onChange={(event) => setShowActualSize(event.target.checked)}
    className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
  />
  Show actual size on A4
</label>
            

            <div className="my-4 flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={selectedImage.isLoading || selectedImage.isPreviewLoading}
                onClick={() => void handleRip()}
                className="rounded-lg bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-gray-300"
              >
                {selectedImage.isLoading
                  ? 'RIP in progress...'
                  : selectedImage.isPreviewLoading
                    ? 'Preparing separations...'
                    : 'RIP'}
              </button>
              {selectedImage.status && (
                <p role="status" className="text-sm text-gray-600">
                  {selectedImage.status}
                </p>
              )}
            </div>

            <fieldset className="mb-5 space-y-4 rounded-lg border border-gray-200 p-4">
              <legend className="px-2 text-sm font-semibold text-gray-900">
                Shared RIP settings
              </legend>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <label className="text-sm text-gray-700">
                  Print width (inches)
                  <input
                    type="number"
                    min="1"
                    max="24"
                    step="0.1"
                    value={ripSettings.printWidthInches}
                    onChange={(event) =>
                      changeRipSettings((current) => ({
                        ...current,
                        printWidthInches: Number(event.target.value),
                      }))
                    }
                    className="mt-1 w-full rounded-md border border-gray-300 p-2"
                  />
                </label>
                <label className="text-sm text-gray-700">
                  Output resolution
                  <select
                    value={ripSettings.outputDpi}
                    onChange={(event) =>
                      changeRipSettings((current) => ({
                        ...current,
                        outputDpi: Number(event.target.value),
                      }))
                    }
                    className="mt-1 w-full rounded-md border border-gray-300 bg-white p-2"
                  >
                    <option value={300}>300 DPI</option>
                    <option value={600}>600 DPI</option>
                    <option value={1200}>1200 DPI</option>
                  </select>
                </label>
                <label className="text-sm text-gray-700">
                  Screen frequency (LPI)
                  <input
                    type="number"
                    min="10"
                    max="150"
                    step="1"
                    value={ripSettings.screenFrequencyLpi}
                    onChange={(event) =>
                      changeRipSettings((current) => ({
                        ...current,
                        screenFrequencyLpi: Number(event.target.value),
                      }))
                    }
                    className="mt-1 w-full rounded-md border border-gray-300 p-2"
                  />
                </label>
                <label className="text-sm text-gray-700">
                  Dot shape
                  <select
                    value={ripSettings.dotShape}
                    onChange={(event) =>
                      changeRipSettings((current) => ({
                        ...current,
                        dotShape: event.target.value as DotShape,
                      }))
                    }
                    className="mt-1 w-full rounded-md border border-gray-300 bg-white p-2"
                  >
                    <option value="ellipse">Ellipse</option>
                    <option value="round">Round</option>
                    <option value="line">Line</option>
                  </select>
                </label>
                <label className="text-sm text-gray-700">
                  Total ink limit (%)
                  <input
                    type="number"
                    min="100"
                    max="400"
                    step="1"
                    value={ripSettings.totalInkLimitPercent}
                    onChange={(event) =>
                      changeRipSettings((current) => ({
                        ...current,
                        totalInkLimitPercent: Number(event.target.value),
                      }))
                    }
                    className="mt-1 w-full rounded-md border border-gray-300 p-2"
                  />
                </label>
                <label className="text-sm text-gray-700 sm:col-span-2">
                  ICC profile
                  <select
                    value={selectedProfileId}
                    onChange={(event) => changeProfile(event.target.value)}
                    className="mt-1 w-full rounded-md border border-gray-300 bg-white p-2"
                  >
                    <option value="">Standard CMYK</option>
                    {profiles.map((profile) => (
                      <option key={profile.id} value={profile.id}>
                        {profile.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-sm text-gray-700">
                  Plate preview
                  <select
                    value={displayMode}
                    onChange={(event) => changeDisplayMode(event.target.value as DisplayMode)}
                    className="mt-1 w-full rounded-md border border-gray-300 bg-white p-2"
                  >
                    <option value="color">Colors</option>
                    <option value="grayscale">Grayscale</option>
                  </select>
                </label>
              </div>
            </fieldset>

            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {plateDetails.map(({ key, label, shortLabel }) => (
                <section key={key} className="rounded-lg border border-gray-200 p-3">
                  <h3 className="mb-2 text-sm font-semibold text-gray-900">
                    {label} ({shortLabel})
                  </h3>
                  <div className="flex h-40 items-center justify-center rounded bg-gray-50">
                    {selectedImage.plates || selectedImage.previewPlates ? (
                      <img
                        src={selectedImage.plates?.[key] ?? selectedImage.previewPlates?.[key] ?? ''}
                        alt={`${label} ${selectedImage.plates ? 'RIP' : 'pre-RIP'} plate`}
                        className={`h-full w-full object-contain ${
                          displayMode === 'grayscale' ? 'grayscale' : ''
                        }`}
                      />
                    ) : (
                      <span className="text-xs text-gray-400">
                        {selectedImage.isPreviewLoading
                          ? 'Generating pre-RIP separation...'
                          : 'Pre-RIP separation unavailable'}
                      </span>
                    )}
                  </div>
                  {selectedImage.plates?.[key] && (
                    <a
                      href={selectedImage.plates[key]}
                      download
                      className="mt-2 inline-block text-xs text-blue-600 hover:underline"
                    >
                      Download PNG
                    </a>
                  )}
                  <label className="mt-3 flex items-center gap-2 text-sm text-gray-700">
                    <input
                      type="checkbox"
                      checked={visibleChannels[key]}
                      onChange={(event) =>
                        setVisibleChannels((current) => ({
                          ...current,
                          [key]: event.target.checked,
                        }))
                      }
                      className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                    />
                    Show in preview
                  </label>
                  <label className="mt-3 block text-sm text-gray-700">
                    Screen angle (degrees)
                    <input
                      type="number"
                      min="0"
                      max="180"
                      step="1"
                      value={ripSettings.angles[key]}
                      onChange={(event) =>
                        changeRipSettings((current) => ({
                          ...current,
                          angles: {
                            ...current.angles,
                            [key]: Number(event.target.value),
                          },
                        }))
                      }
                      className="mt-1 w-full rounded-md border border-gray-300 p-2"
                    />
                  </label>
                </section>
              ))}
            </div>
            {selectedImage.plates && (
              <div className="mt-5 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={
                    displayMode !== 'grayscale' ||
                    !plateDetails.some(({ key }) => visibleChannels[key]) ||
                    selectedImage.isLoading ||
                    isDownloadingSeparation
                  }
                  onClick={() => void handleDownloadSeparation()}
                  className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-gray-300"
                >
                  {isDownloadingSeparation ? 'Creating PDF...' : 'Download separation'}
                </button>
                {downloadStatus && (
                  <p role="status" className="text-sm text-gray-600">
                    {downloadStatus}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
