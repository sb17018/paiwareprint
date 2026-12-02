###### *this is very start point of the decription to be verified along the development process*

# paiwearprint — Automated Screen Print Color Separation SaaS

##### *setup*
1. Import paiwearprint-jira-import.csv directly in Jira via System > External System Import > CSV (or Project Settings > Import).

**paiwearprint** is a web-based Software-as-a-Service (SaaS) platform that automatically extracts, isolates, and separates colors from uploaded artwork into press-ready screen printing films and color channels. Built for screen print shops, apparel decorators, and graphic designers, it eliminates hours of manual channel splitting, trapping, and halftoning in desktop editors.

---

## ✨ Key Features

* **Automated Spot Color Quantization:** Uses perceptual color algorithms (CIELAB) and K-Means clustering to isolate clean, distinct plastisol or water-based ink channels.
* **Automatic White Underbase & Highlight White:** Generates choke-adjusted white underbase plates and crisp highlight white channels specifically calibrated for dark garments.
* **Simulated Process & CMYK Separations:** Converts complex photorealistic artwork into simulated process spot channels or standard 4-color CMYK process plates.
* **Custom Halftone & RIP Screening:** Apply press-ready LPI (lines per inch), mesh-specific dot angles (to prevent moiré patterns), and dot shapes (round, elliptical, line) per screen.
* **Registration Marks & Film Output:** Automatically embeds corner crop marks, center registration targets, and ink color labels onto 100% opaque black film positives (PDF, TIFF, PNG).
* **Trapping & Choke/Spread Controls:** Fine-tune pixel chokes and spreads between adjacent ink layers to prevent registration gaps on manual and automatic presses.
* **Interactive Garment & Press Simulator:** Toggle individual screens on/off, reorder print sequences, and preview the final print on custom shirt colors before burning screens.
* **Print Shop REST API:** Automate artwork pre-press and color separation directly inside custom web-to-print and fulfillment workflows.

---

## 🛠️ Tech Stack

* **Frontend:** Next.js (React), TypeScript, Tailwind CSS, HTML5 Canvas / WebGL (for real-time screen & halftone preview)
* **Backend:** Node.js / FastAPI (Python)
* **Image & Pre-Press Engine:** OpenCV, Pillow, NumPy, SciKit-Learn (Color Quantization), ImageMagick, Ghostscript (Film Positive PDF Generation)
* **Database & Auth:** PostgreSQL, Prisma ORM, NextAuth.js / Clerk
* **Storage & Queue:** AWS S3 / Cloudflare R2 (artwork & film positives), Redis + BullMQ (async separation jobs)
* **Payments & Billing:** Stripe (Shop subscriptions & pay-per-separation credits)

---

## 🚀 Getting Started

### Prerequisites

* Node.js `>= 18.x`
* Python `>= 3.10` (for the pre-press and halftone worker)
* PostgreSQL & Redis instances
* S3-compatible object storage bucket

### Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com
   cd paiwearprint
   ```

2. **Install frontend & API dependencies**
   ```bash
   npm install
   ```

3. **Install image processing & RIP worker dependencies**
   ```bash
   cd worker
   pip install -r requirements.txt
   cd ..
   ```

4. **Configure environment variables**
   Copy the example environment file and fill in your credentials:
   ```bash
   cp .env.example .env
   ```

5. **Run database migrations**
   ```bash
   npx prisma migrate dev
   ```

6. **Start the development servers**
   ```bash
   # Terminal 1: Next.js Web App
   npm run dev

   # Terminal 2: Background Screen Print Separation Worker
   python worker/main.py
   ```

   Open `http://localhost:3000` in your browser.

---

## ⚙️ Environment Variables

Create a `.env` file in the root directory with the following variables:

```env
# App
NEXT_PUBLIC_APP_URL=http://localhost:3000

# Database
DATABASE_URL="postgresql://user:password@localhost:5432/paiwearprint"

# Redis (Job Queue)
REDIS_URL="redis://localhost:6379"

# Auth
NEXTAUTH_SECRET="your-secret-key"
NEXTAUTH_URL="http://localhost:3000"

# Object Storage (S3 / R2)
S3_BUCKET_NAME="paiwearprint-films"
S3_REGION="auto"
S3_ACCESS_KEY_ID="your-access-key"
S3_SECRET_ACCESS_KEY="your-secret-key"
S3_ENDPOINT="https://your-storage-endpoint.com"

# Stripe Billing
STRIPE_SECRET_KEY="sk_test_..."
STRIPE_WEBHOOK_SECRET="whsec_..."
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY="pk_test_..."
```

---

## 📡 API Usage (Example)

Paid shop tiers include access to the REST API for automated screen print pre-press pipelines.

```bash
curl -X POST https://paiwearprint.com \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -F "image=@/path/to/artwork.png" \
  -F "max_screens=6" \
  -F "separation_type=simulated_process" \
  -F "underbase=true" \
  -F "underbase_choke_px=2" \
  -F "halftone_lpi=55" \
  -F "halftone_angle=22.5" \
  -F "registration_marks=true" \
  -F "output_format=pdf_films"
```

### Example Response

```json
{
  "job_id": "sep_98a7b6c5d4",
  "status": "completed",
  "total_screens": 4,
  "screens": [
    { "order": 1, "name": "Underbase White", "hex": "#FFFFFF", "mesh_recommendation": "156", "lpi": 55, "angle": 22.5 },
    { "order": 2, "name": "Pantone 185 C", "hex": "#E63946", "mesh_recommendation": "230", "lpi": 55, "angle": 52.5 },
    { "order": 3, "name": "Black", "hex": "#1A1A1A", "mesh_recommendation": "230", "lpi": 55, "angle": 82.5 },
    { "order": 4, "name": "Highlight White", "hex": "#FFFFFF", "mesh_recommendation": "280", "lpi": 55, "angle": 22.5 }
  ],
  "download_url": "https://paiwearprint.com"
}
```

---

## 📁 Project Structure

```text
paiwearprint/
├── src/
│   ├── app/              # Next.js App Router pages & API routes
│   ├── components/       # UI components, press simulator & film viewer
│   ├── lib/              # Auth, Stripe, S3, and queue utilities
│   └── types/            # TypeScript definitions
├── worker/
│   ├── processors/       # Spot color, underbase, trapping & halftone RIP engines
│   ├── main.py           # Queue consumer for separation jobs
│   └── requirements.txt  # Python dependencies
├── prisma/
│   └── schema.prisma     # Database schema (Users, Shops, Jobs, Credits)
└── public/               # Static assets
```

---

## 🗺️ Roadmap

- [x] Spot color separation & automatic white underbase generation
- [x] Configurable halftone LPI, angles, and registration marks
- [ ] Pantone® Solid Coated / Uncoated ink formula matching
- [ ] Mesh count recommendations based on LPI and ink viscosity
- [ ] Direct-to-Screen (CTS) & inkjet RIP printer integration

---

## 📄 License

This project is proprietary software. All rights reserved. See `LICENSE` for details.