'use client';

import type { DisplayMode, DotShape, useHomePage } from '../hooks/use-home-page';

type HomePageViewProps = ReturnType<typeof useHomePage>;
type RegistrationChannel = 'cyan' | 'magenta' | 'yellow' | 'black';

const registrationMarkColors: Record<RegistrationChannel, string> = {
  cyan: '#00aeef',
  magenta: '#ec008c',
  yellow: '#fff200',
  black: '#231f20',
};

function A4RegistrationMarks({
  channel = 'black',
}: {
  channel?: RegistrationChannel;
}) {
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-10 h-full w-full"
      viewBox="0 0 210 297"
    >
      <g fill="none" stroke={registrationMarkColors[channel]} strokeWidth="0.35">
        <path d="M6 2v8 M2 6h8 M204 2v8 M200 6h8 M6 287v8 M2 291h8 M204 287v8 M200 291h8" />
      </g>
    </svg>
  );
}

function A4PreviewInfo({
  channel,
  text,
}: {
  channel: RegistrationChannel;
  text: string;
}) {
  return (
    <div
      className="pointer-events-none absolute left-[4.76%] right-[4.76%] top-[1%] z-20 overflow-hidden text-ellipsis whitespace-nowrap text-center text-[8px] leading-none mix-blend-multiply"
      style={{ color: registrationMarkColors[channel] }}
    >
      {text}
    </div>
  );
}

export function HomePageView({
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
}: HomePageViewProps) {
  const a4MetadataStage = selectedImage?.plates ? 'RIP' : 'Pre-RIP';
  const a4MetadataTimestamp = selectedImage?.plates
    ? selectedImage.ripCreatedAt
    : selectedImage?.previewCreatedAt;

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
          <div className="flex items-center gap-3">
            <img
              src={pending.previewUrl}
              alt=""
              aria-hidden="true"
              className="h-16 w-16 shrink-0 rounded bg-gray-50 object-contain"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-gray-700">{pending.file.name}</p>
              {pending.isPreparing && (
                <p role="status" className="mt-1 text-xs text-gray-600">
                  Preparing at 300 DPI...
                </p>
              )}
              {pending.error && <p className="mt-1 text-xs text-red-600">{pending.error}</p>}
              {pending.widthPx && pending.heightPx && (
                <p className="mt-1 text-xs text-gray-500">
                  {pending.widthPx} x {pending.heightPx} px at 300 DPI
                </p>
              )}
            </div>
          </div>
          <div className="mt-3 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setActivePendingUploadId(pending.id)}
              className="text-sm font-medium text-blue-600 hover:underline"
            >
              View preview
            </button>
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
    disabled={
      pendingUploads.length === 0 ||
      isUploadingImages ||
      pendingUploads.some((pending) => pending.isPreparing || pending.error !== null)
    }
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
          {imageStatus && <p className="mb-3 text-sm text-red-600">{imageStatus}</p>}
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

      {activePendingUpload && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pending-preview-title"
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-2 sm:p-4"
        >
          <div className="flex h-[96vh] w-full max-w-[98vw] flex-col overflow-hidden rounded-xl bg-white shadow-xl">
            <div className="flex items-start justify-between gap-4 border-b border-gray-200 p-4">
              <div className="min-w-0">
                <h2 id="pending-preview-title" className="truncate text-lg font-semibold text-gray-900">
                  {activePendingUpload.file.name}
                </h2>
                {activePendingUpload.widthPx && activePendingUpload.heightPx && (
                  <p className="mt-1 text-sm text-gray-500">
                    {activePendingUpload.widthPx} x {activePendingUpload.heightPx} px at 300 DPI
                    {' | '}
                    {((activePendingUpload.widthPx / 300) * 25.4).toFixed(1)} x{' '}
                    {((activePendingUpload.heightPx / 300) * 25.4).toFixed(1)} mm
                  </p>
                )}
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {pendingUploads.length > 1 && (
                  <>
                    <span className="text-xs text-gray-500">
                      {pendingUploads.findIndex(
                        (pending) => pending.id === activePendingUploadId
                      ) + 1}{' '}
                      / {pendingUploads.length}
                    </span>
                    <button
                      type="button"
                      disabled={
                        pendingUploads.findIndex(
                          (pending) => pending.id === activePendingUploadId
                        ) === 0
                      }
                      onClick={() => {
                        const index = pendingUploads.findIndex(
                          (pending) => pending.id === activePendingUploadId
                        );
                        if (index > 0) setActivePendingUploadId(pendingUploads[index - 1].id);
                      }}
                      className="rounded-md border border-gray-300 px-2 py-1 text-sm text-gray-700 disabled:opacity-40"
                    >
                      Previous
                    </button>
                    <button
                      type="button"
                      disabled={
                        pendingUploads.findIndex(
                          (pending) => pending.id === activePendingUploadId
                        ) === pendingUploads.length - 1
                      }
                      onClick={() => {
                        const index = pendingUploads.findIndex(
                          (pending) => pending.id === activePendingUploadId
                        );
                        if (index < pendingUploads.length - 1) {
                          setActivePendingUploadId(pendingUploads[index + 1].id);
                        }
                      }}
                      className="rounded-md border border-gray-300 px-2 py-1 text-sm text-gray-700 disabled:opacity-40"
                    >
                      Next
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setActivePendingUploadId(null)}
                  className="rounded-md border border-gray-300 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50"
                >
                  Close
                </button>
              </div>
            </div>

            <div className="flex gap-2 border-b border-gray-200 p-3">
              <button
                type="button"
                aria-pressed={pendingPreviewMode === 'maximum'}
                onClick={() => setPendingPreviewMode('maximum')}
                className={`rounded-md px-3 py-1.5 text-sm font-medium ${
                  pendingPreviewMode === 'maximum'
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                Maximum size
              </button>
              <button
                type="button"
                aria-pressed={pendingPreviewMode === 'a4'}
                onClick={() => setPendingPreviewMode('a4')}
                className={`rounded-md px-3 py-1.5 text-sm font-medium ${
                  pendingPreviewMode === 'a4'
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                A4 physical size
              </button>
            </div>

            {activePendingUpload.isPreparing && (
              <p role="status" className="px-4 pt-3 text-sm text-gray-600">
                Preparing image at 300 DPI...
              </p>
            )}
            {activePendingUpload.error && (
              <p role="alert" className="px-4 pt-3 text-sm text-red-600">
                {activePendingUpload.error}
              </p>
            )}

            <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto bg-gray-200 p-3">
              {pendingPreviewMode === 'maximum' ? (
                <img
                  src={activePendingUpload.previewUrl}
                  alt={`Maximum-size preview of ${activePendingUpload.file.name}`}
                  className="max-h-full max-w-full object-contain"
                />
              ) : activePendingUpload.widthPx && activePendingUpload.heightPx ? (
                <div className="relative flex aspect-[210/297] h-[72vh] shrink-0 items-center justify-center overflow-visible bg-white shadow">
                  <img
                    src={activePendingUpload.previewUrl}
                    alt={`300-DPI physical-size preview of ${activePendingUpload.file.name} on A4`}
                    className="max-w-none object-contain"
                    style={{
                      width: `${
                        (activePendingUpload.widthPx / 300 / (210 / 25.4)) * 100
                      }%`,
                      height: 'auto',
                    }}
                  />
                  <A4RegistrationMarks />
                </div>
              ) : (
                <p className="text-sm text-gray-600">A4 preview unavailable.</p>
              )}
            </div>
          </div>
        </div>
      )}

      {selectedImage && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="rip-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 sm:p-5"
        >
          <div className="h-[96vh] max-h-[96vh] w-full max-w-[98vw] overflow-y-auto rounded-xl bg-white p-4 shadow-xl sm:p-6">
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

            <div className="mb-3 flex flex-wrap items-center gap-2" role="group" aria-label="RIP preview size">
              <button
                type="button"
                aria-pressed={ripPreviewMode === 'maximum'}
                onClick={() => setRipPreviewMode('maximum')}
                className={`rounded-md px-3 py-1.5 text-sm font-medium ${
                  ripPreviewMode === 'maximum'
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                Maximum size
              </button>
              <button
                type="button"
                aria-pressed={ripPreviewMode === 'a4'}
                onClick={() => setRipPreviewMode('a4')}
                className={`rounded-md px-3 py-1.5 text-sm font-medium ${
                  ripPreviewMode === 'a4'
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                A4 physical size
              </button>
            </div>

            <div
              role="img"
              aria-label={
                ripPreviewMode === 'a4'
                  ? `Physical-size preview of ${selectedImage.name} on A4`
                  : selectedImage.plates
                    ? 'RIP composite preview'
                    : selectedImage.previewPlates
                      ? 'Pre-RIP composite preview'
                      : `Preview of ${selectedImage.name}`
              }
              className="relative flex h-[64vh] min-h-[40vh] max-h-[720px] items-center justify-center overflow-auto rounded-lg bg-gray-100 p-3"
            >
              {ripPreviewMode === 'a4' ? (
                <div className="flex h-full w-full items-start justify-center overflow-auto rounded-lg bg-gray-200 p-3">
                  <div className="relative flex aspect-[210/297] h-[60vh] shrink-0 items-center justify-center overflow-visible bg-white shadow">
                    {selectedImage.plates || selectedImage.previewPlates ? (
                      <>
                        <img
                          src={selectedImage.previewUrl}
                          alt=""
                          aria-hidden="true"
                          className="hidden"
                          onLoad={(event) =>
                            setActualImageWidthPx(event.currentTarget.naturalWidth)
                          }
                        />
                        {plateDetails.some(({ key }) => visibleChannels[key]) ? (
                          plateDetails.map(({ key }) => {
                            if (!visibleChannels[key]) return null;
                            const plateUrl =
                              selectedImage.plates?.[key] ??
                              selectedImage.previewPlates?.[key];

                            return plateUrl ? (
                              <div key={key} className="contents">
                                <img
                                  src={plateUrl}
                                  alt=""
                                  aria-hidden="true"
                                  className="absolute left-1/2 top-1/2 max-w-none -translate-x-1/2 -translate-y-1/2 object-contain mix-blend-multiply"
                                  style={{
                                    width:
                                      actualImageWidthPx === null
                                        ? '0%'
                                        : `${(actualImageWidthPx / 300 / (210 / 25.4)) * 100}%`,
                                    height: 'auto',
                                  }}
                                />
                                <A4RegistrationMarks channel={key} />
                                {a4MetadataTimestamp && (
                                  <A4PreviewInfo
                                    channel={key}
                                    text={`${a4MetadataStage} CMYK | ${selectedImage.name} | ${a4MetadataTimestamp}`}
                                  />
                                )}
                              </div>
                            ) : null;
                          })
                        ) : (
                          <span className="text-sm text-gray-500">
                            All separation channels are hidden.
                          </span>
                        )}
                      </>
                    ) : (
                      <img
                        src={selectedImage.previewUrl}
                        alt={`300-DPI physical-size preview of ${selectedImage.name} on A4`}
                        onLoad={(event) =>
                          setActualImageWidthPx(event.currentTarget.naturalWidth)
                        }
                        className="max-w-none object-contain"
                        style={{
                          width:
                            actualImageWidthPx === null
                              ? '0%'
                              : `${(actualImageWidthPx / 300 / (210 / 25.4)) * 100}%`,
                          height: 'auto',
                        }}
                      />
                    )}
                    {!selectedImage.plates && !selectedImage.previewPlates && (
                      <A4RegistrationMarks />
                    )}
                  </div>
                </div>
              ) : (
                <div className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-lg bg-white p-3">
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
