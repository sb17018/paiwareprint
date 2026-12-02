# PicUpload — Next.js Picture Upload UI

A clean, responsive Next.js (App Router) web application providing a user interface for selecting, previewing, and uploading images.

## Features

- **Branded Header Component:** Sticky navigation header featuring the application logo and title.
- **Image File Picker:** Styled upload dropzone accepting `PNG`, `JPG`, and `WEBP` files (`accept="image/*"`).
- **Live Client-Side Preview:** Generates an instant thumbnail preview using `URL.createObjectURL()` before uploading.
- **File Management:** Displays the selected filename with a quick option to remove or replace the chosen picture.
- **FormData Ready:** Prepares the selected file inside a standard `FormData` payload ready to connect to a Next.js API Route or Server Action.

---

## Tech Stack

- **Framework:** [Next.js 15](https://nextjs.org) (App Router)
- **Language:** TypeScript
- **Styling:** [Tailwind CSS v4](https://tailwindcss.com) (`@tailwindcss/postcss`)
- **UI Runtime:** React 19

---

## Project Structure

```text
UI/
├── app/
│   ├── globals.css          # Tailwind CSS v4 import (@import "tailwindcss";)
│   ├── layout.tsx           # Root HTML layout and metadata
│   └── page.tsx             # Main picture upload UI and state logic
├── components/
│   └── Header.tsx           # Reusable header with logo and branding
├── public/
│   └── logo.svg             # Application logo asset
├── next.config.ts           # Next.js configuration
├── package.json             # Dependencies and npm scripts
├── postcss.config.mjs       # PostCSS configuration for Tailwind CSS
└── tsconfig.json            # TypeScript configuration and path aliases (@/*)
```

---

## Getting Started

### 1. Prerequisites

- [Node.js](https://nodejs.org) **18.18** or newer
- `npm` (included with Node.js)

### 2. Installation

Navigate to the project directory and install the dependencies:

```bash
npm install
```

*(If Tailwind styles are not compiling, ensure Tailwind v4 and PostCSS packages are installed:)*

```bash
npm install -D tailwindcss @tailwindcss/postcss postcss
```

### 3. Run the Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser to view the application.

---

## Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Starts the local development server on port `3000` |
| `npm run build` | Creates an optimized production build |
| `npm run start` | Runs the compiled production server |

---

## Connecting a Backend Endpoint

Currently, `app/page.tsx` simulates an upload delay after constructing a `FormData` object:

```tsx
const formData = new FormData();
formData.append('file', selectedFile);
```

To persist uploaded images:
1. Create a Route Handler at `app/api/upload/route.ts` to receive the `POST` request and parse `await request.formData()`.
2. Save the file buffer to local storage (`public/uploads`) or a cloud provider (such as AWS S3, Cloudinary, or UploadThing).
3. Uncomment the `fetch('/api/upload', ...)` block inside `handleSubmit` in `app/page.tsx`.

---

## Customization

- **Logo:** Replace `public/logo.svg` with your own logo file and update the `src` prop in `components/Header.tsx`.
- **Accepted File Types:** Modify the `accept="image/*"` attribute on the `<input type="file" />` element in `app/page.tsx` to restrict or expand allowed formats.
