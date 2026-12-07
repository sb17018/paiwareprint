'use client';

import { useEffect, useState, type ChangeEvent } from 'react';

type PlateKey = 'cyan' | 'magenta' | 'yellow' | 'black';
export type DotShape = 'round' | 'ellipse' | 'line';
export type DisplayMode = 'color' | 'grayscale';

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
  previewCreatedAt: string | null;
  previewProfileId: string | null;
  previewSettingsKey: string | null;
  plates: CmykPlates | null;
  ripCreatedAt: string | null;
}

interface PendingUpload {
  id: string;
  file: File;
  previewUrl: string;
  widthPx: number | null;
  heightPx: number | null;
  isPreparing: boolean;
  error: string | null;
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

function getPreviewSettingsKey(settings: RipSettings, profileId: string): string {
  return JSON.stringify({
    printWidthInches: settings.printWidthInches,
    outputDpi: settings.outputDpi,
    totalInkLimitPercent: settings.totalInkLimitPercent,
    profileId,
  });
}

export function useHomePage() {
  const [activeTab, setActiveTab] = useState<'upload' | 'preview'>('upload');
  const [images, setImages] = useState<ImageEntry[]>([]);
  const [profiles, setProfiles] = useState<ProfileOption[]>([]);
  const [separationImageId, setSeparationImageId] = useState<string | null>(null);
  const [selectedProfileId, setSelectedProfileId] = useState('');
  const [displayMode, setDisplayMode] = useState<DisplayMode>('color');
  const [ripPreviewMode, setRipPreviewMode] = useState<'maximum' | 'a4'>('maximum');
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
  const [pendingPreviewMode, setPendingPreviewMode] = useState<'maximum' | 'a4'>('maximum');
  const [activePendingUploadId, setActivePendingUploadId] = useState<string | null>(null);
  const [isUploadingImages, setIsUploadingImages] = useState(false);
  const [uploadStatus, setUploadStatus] = useState('');
  const activePendingUpload = pendingUploads.find(
    (pending) => pending.id === activePendingUploadId
  );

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
            previewCreatedAt: null,
            previewProfileId: null,
            previewSettingsKey: null,
            plates: null,
            ripCreatedAt: null,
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

    const additions = files.map((file) => ({
      id: crypto.randomUUID(),
      file,
      previewUrl: URL.createObjectURL(file),
        widthPx: null,
        heightPx: null,
        isPreparing: true,
        error: null,
      }));

    setPendingUploads((current) => [...current, ...additions]);
    setActivePendingUploadId(additions[0].id);
  setUploadStatus('');

    additions.forEach((pending) => {
      void (async () => {
        try {
          const formData = new FormData();
          formData.append('file', pending.file);
          const response = await fetch('/api/image-previews', {
            method: 'POST',
            body: formData,
          });

          if (!response.ok) {
            const data = (await response.json()) as { error?: string };
            throw new Error(data.error || 'Could not prepare image preview.');
          }

          const widthPx = Number(response.headers.get('X-Image-Width'));
          const heightPx = Number(response.headers.get('X-Image-Height'));
          if (!Number.isSafeInteger(widthPx) || !Number.isSafeInteger(heightPx)) {
            throw new Error('The server did not return prepared image dimensions.');
          }

          const blob = await response.blob();
          const preparedFile = new File([blob], pending.file.name, {
            type: blob.type || pending.file.type,
          });
          const previewUrl = URL.createObjectURL(preparedFile);

          setPendingUploads((current) => {
            if (!current.some((item) => item.id === pending.id)) {
              URL.revokeObjectURL(previewUrl);
              return current;
            }

            return current.map((item) => {
              if (item.id !== pending.id) return item;
              URL.revokeObjectURL(item.previewUrl);
              return {
                ...item,
                file: preparedFile,
                previewUrl,
                widthPx,
                heightPx,
                isPreparing: false,
              };
            });
          });
        } catch (error) {
          setPendingUploads((current) =>
            current.map((item) =>
              item.id === pending.id
                ? {
                    ...item,
                    isPreparing: false,
                    error:
                      error instanceof Error
                        ? error.message
                        : 'Could not prepare image preview.',
                  }
                : item
            )
          );
        }
      })();
    });
};

const handleRemovePendingUpload = (id: string) => {
  if (activePendingUploadId === id) setActivePendingUploadId(null);
  setPendingUploads((current) => {
    const removed = current.find((item) => item.id === id);
    if (removed) URL.revokeObjectURL(removed.previewUrl);
    return current.filter((item) => item.id !== id);
  });
};

const handleUploadImages = async () => {
  if (
    pendingUploads.length === 0 ||
    isUploadingImages ||
    pendingUploads.some((pending) => pending.isPreparing || pending.error)
  ) {
    return;
  }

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
          previewCreatedAt: null,
          previewProfileId: null,
          previewSettingsKey: null,
          plates: null,
          ripCreatedAt: null,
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
    setActivePendingUploadId((current) =>
      failedUploads.some((pending) => pending.id === current) ? current : null
    );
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
      previewCreatedAt: null,
      previewProfileId: null,
      previewSettingsKey: null,
      status: 'Generating pre-RIP separations...',
    }));

    try {
      const response = await fetch('/api/separation-previews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageId: image.storedName ?? image.id,
          profileId,
          displayMode: 'color',
          ripSettings,
        }),
      });
      const data = (await response.json()) as {
        error?: string;
        preview?: {
          imageId: string;
          createdAt: string;
          plates: PreRipPlates;
        };
      };
      if (!response.ok) throw new Error(data.error || 'Could not create pre-RIP separations.');
      const preview = data.preview;
      if (
        !preview?.plates.cyan ||
        !preview.plates.magenta ||
        !preview.plates.yellow ||
        !preview.plates.black ||
        typeof preview.createdAt !== 'string'
      ) {
        throw new Error('The server did not return complete pre-RIP data.');
      }

      updateImage(image.id, (current) => ({
        ...current,
        storedName: preview.imageId,
        previewPlates: preview.plates,
        previewCreatedAt: preview.createdAt,
        previewProfileId: profileId,
        previewSettingsKey: getPreviewSettingsKey(ripSettings, profileId),
        status: 'Pre-RIP separations ready.',
      }));
    } catch (error) {
      updateImage(image.id, (current) => ({
        ...current,
        previewPlates: null,
        previewCreatedAt: null,
        previewProfileId: null,
        previewSettingsKey: null,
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
      ripCreatedAt: null,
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

    try {
      const response = await fetch('/api/separations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageId: selectedImage.storedName ?? selectedImage.id,
          profileId: selectedProfileId,
          displayMode: 'color',
          ripSettings,
        }),
      });
      const data = (await response.json()) as {
        error?: string;
        separation?: {
          imageId: string;
          createdAt: string;
          plates: CmykPlates;
        };
      };
      if (!response.ok) throw new Error(data.error || 'RIP failed.');
      const separation = data.separation;
      if (!separation?.plates.composite || typeof separation.createdAt !== 'string') {
        throw new Error('The server did not return complete RIP data.');
      }

      updateImage(selectedImage.id, (image) => ({
        ...image,
        storedName: separation.imageId,
        plates: separation.plates,
        ripCreatedAt: separation.createdAt,
        status: 'RIP complete.',
      }));
    } catch (error) {
      updateImage(selectedImage.id, (image) => ({
        ...image,
        plates: null,
        ripCreatedAt: null,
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
      const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib');
      const pdf = await PDFDocument.create();
      const font = await pdf.embedFont(StandardFonts.Helvetica);
      const pageWidth = 595.28;
      const pageHeight = 841.89;
      const pointsPerMm = 72 / 25.4;
      const markOffset = 6 * pointsPerMm;
      const markHalfLength = 4 * pointsPerMm;
      const markThickness = 0.35 * pointsPerMm;
      const exportedAt = new Date().toISOString();
      const safePictureName = selectedImage.name.replace(/[^\x20-\x7E]/g, '?');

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

        const labelPrefix = `${plate.label} (${plate.shortLabel}) | `;
        const labelSuffix = ` | ${exportedAt}`;
        const maxLabelWidth = pageWidth - 2 * (markOffset + markHalfLength);
        const makeLabel = (pictureName: string) =>
          `${labelPrefix}${pictureName}${labelSuffix}`;
        let pictureName = safePictureName;
        while (
          pictureName.length > 0 &&
          font.widthOfTextAtSize(makeLabel(pictureName), 8) > maxLabelWidth
        ) {
          pictureName = pictureName.slice(0, -1);
        }
        if (pictureName.length < safePictureName.length) {
          while (
            pictureName.length > 0 &&
            font.widthOfTextAtSize(makeLabel(`${pictureName}...`), 8) > maxLabelWidth
          ) {
            pictureName = pictureName.slice(0, -1);
          }
          pictureName = `${pictureName}...`;
        }
        const metadataLine = makeLabel(pictureName);
        const metadataWidth = font.widthOfTextAtSize(metadataLine, 8);
        page.drawText(metadataLine, {
          x: (pageWidth - metadataWidth) / 2,
          y: pageHeight - markOffset - 2.5,
          size: 8,
          font,
        });
        page.drawImage(embeddedImage, {
          x: (pageWidth - imageWidth) / 2,
          y: margin + (availableHeight - imageHeight) / 2,
          width: imageWidth,
          height: imageHeight,
        });

        const markCenters = [
          { x: markOffset, y: pageHeight - markOffset },
          { x: pageWidth - markOffset, y: pageHeight - markOffset },
          { x: markOffset, y: markOffset },
          { x: pageWidth - markOffset, y: markOffset },
        ];
        for (const { x, y } of markCenters) {
          page.drawLine({
            start: { x: x - markHalfLength, y },
            end: { x: x + markHalfLength, y },
            thickness: markThickness,
            color: rgb(0, 0, 0),
          });
          page.drawLine({
            start: { x, y: y - markHalfLength },
            end: { x, y: y + markHalfLength },
            thickness: markThickness,
            color: rgb(0, 0, 0),
          });
        }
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
    const profileId = image.previewProfileId ?? '';
    setActualImageWidthPx(null);
    setSelectedProfileId(profileId);
    setVisibleChannels({ cyan: true, magenta: true, yellow: true, black: true });
    setRipPreviewMode('maximum');
    setDownloadStatus('');
    setSeparationImageId(image.id);
    if (
      !image.isPreviewLoading &&
      (!image.previewPlates ||
        !image.previewCreatedAt ||
        image.previewSettingsKey !== getPreviewSettingsKey(ripSettings, profileId))
    ) {
      void generatePreRipPreview(image, profileId);
    }
  };


  return {
    activeTab,
    setActiveTab,
    pendingUploads,
    pendingPreviewMode,
    setPendingPreviewMode,
    activePendingUpload,
    activePendingUploadId,
    setActivePendingUploadId,
    handleImageChange,
    isUploadingImages,
    handleRemovePendingUpload,
    handleUploadImages,
    uploadStatus,
    handleProfileUpload,
    imageStatus,
    profileStatus,
    images,
    openRipDialog,
    selectedImage,
    setSeparationImageId,
    ripPreviewMode,
    setRipPreviewMode,
    actualImageWidthPx,
    setActualImageWidthPx,
    plateDetails,
    visibleChannels,
    setVisibleChannels,
    handleRip,
    ripSettings,
    changeRipSettings,
    profiles,
    selectedProfileId,
    changeProfile,
    displayMode,
    changeDisplayMode,
    isDownloadingSeparation,
    handleDownloadSeparation,
    downloadStatus,
  };
}
