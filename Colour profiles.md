![][image1]

You control CMYK separation primarily through ICC color profiles, black-generation algorithms (GCR/UCR), and halftone screening rules—rather than by switching libraries.

In print production (such as screen printing, offset, or DTG), sharp (which wraps libvips and LittleCMS) already gives you production-grade color management if you feed it the right profiles and math.

Here is how each layer controls the separation output:

---

1\. ICC Color Profiles (Most Important for Accuracy)

Without an ICC profile, sharp().toColourspace('cmyk') uses a generic mathematical conversion that ignores how real ink behaves on paper or fabric. Supplying an .icc profile via sharp().withIccProfile() controls:

* **Total Ink Limit (TIL / TAC):** Caps the combined percentage of C+M+Y+K (e.g., 300% for coated paper vs. 240% for uncoated paper or garments) so ink doesn't puddle or bleed.  
* **Dot Gain (TVI):** Compensates for how much ink spreads when absorbed into the substrate.  
* **Black Generation (GCR / UCR):**  
  * **GCR (Gray Component Replacement):** Replaces overlapping C+M+Y grays with Black (K) ink across the whole tonal range, saving colored ink and stabilizing neutral grays.  
  * **UCR (Under Color Removal):** Replaces C+M+Y with K primarily in the darkest shadow areas.

**How to apply it in your route.ts:**

Place standard .icc files (such as *Coated FOGRA39* for European offset, *US Web Coated SWOP v2*, or a custom RIP profile) in a profiles/ folder and pass them to sharp:

ts

```
const cmykImage = sharp(buffer)
  .toColourspace('cmyk')
  .withIccProfile(path.join(process.cwd(), 'profiles', 'CoatedFOGRA39.icc'));
```

Use code with caution.

---

2\. Separation Algorithms (Custom Math vs. Profile-Based)

Depending on your printing method (paiwareprint), you can control the pixel math before or after channel extraction:

* **Standard Profile-Driven CMYK (sharp \+ LittleCMS):** Best for realistic full-color photos on white substrates.  
* **Custom UCR / GCR Formulas:** If you want direct sliders in your UI (e.g., *"Black Generation Strength"* or *"Max Ink Limit"*), you can convert RGB to CMY (C \= 1 \- R, M \= 1 \- G, Y \= 1 \- B) in TypeScript and apply your own K \= min(C, M, Y) \* gcrFactor math directly on the pixel buffer.  
* **Spot / Simulated Process Separation (for Apparel/Screen Printing):** For dark garments, standard CMYK fails because process inks are translucent. Instead, algorithms use **Index Color Separation** or **Simulated Process** (k-means clustering or Euclidean color distance in CIELAB space) to separate an image into opaque spot colors (e.g., Underbase White, Red, Royal Blue, Highlight White).  
* **Halftone Screening (AM vs. FM):** Because printing presses and screens cannot print continuous shades of gray, continuous-tone plates are converted into binary (1-bit) dot patterns:  
  * **AM (Amplitude Modulation):** Traditional grid of dots with varying sizes at specific screen angles (e.g., C: 15°, M: 75°, Y: 0°, K: 45°) to prevent moiré patterns.  
  * **FM (Stochastic / Floyd-Steinberg Dithering):** Randomized micro-dots of equal size, avoiding screen angle issues.

---

3\. Libraries & Tools

Different libraries simply expose different levels of access to those profiles and algorithms:

| Tool / Library | Role in Node.js / Web | When to Use It |
| ----- | ----- | ----- |
| **sharp (libvips \+ lcms2)** | Fast C++ bindings for Node.js | **Best default.** Supports .icc profiles, 16-bit color depth, resizing, and fast raw pixel buffer access. |
| **Custom JS/TS Buffer Math** | Pure JavaScript loop over sharp raw buffers | When you want user-controlled sliders for **UCR/GCR**, **tone curves**, **screen angles**, or **spot-color separation**. |
| **Ghostscript (CLI via child\_process)** | Industry-standard PostScript/PDF RIP | When separating vector PDFs/EPS files, handling overprint rules, or generating true PostScript halftone screens. |
| **ImageMagick (magick CLI)** | General-purpose image manipulation | Useful if you need built-in ordered dithering (\-ordered-dither) or quick command-line profile transforms. |

---

Recommended Next Step for Your App

If you want users to control how separation behaves directly from your UI, you can add a **Separation Settings** panel above the upload button with options like:

1. **ICC Profile Preset** (e.g., *FOGRA39 Coated*, *Uncoated*, or *Generic*).  
2. **Output Mode** (*Color-Tinted Preview* vs. *Grayscale Film Positives* for printing onto transparency film).  
3. **Black Generation (GCR) / Ink Limit** adjustments.

Would you like to add **ICC profile selection**, **grayscale film positive output**, or **halftone dot screening** to your Next.js UI and API route next?

There are dedicated ICC color profiles built specifically for screen printing—typically provided by process ink manufacturers rather than a single universal ISO standard.

Unlike offset paper printing (which relies on global standards like **Coated FOGRA39** in Europe or **US Web Coated SWOP v2** in North America), screen printing varies heavily depending on **ink chemistry** (plastisol vs. water-based), **mesh count** (e.g., 305 mesh), and **substrate** (cotton garments vs. poster stock). Using a standard paper profile like SWOP v2 or FOGRA39 on fabric usually leads to oversaturated shadows and muddy prints because fabric absorbs ink differently and has much higher dot gain (often 20–30%+). \[[1](https://www.screenprinting.com/blogs/news/how-to-screen-print-cmyk-avient-asi-process-inks), [2](https://www.youtube.com/watch?v=E5BLDzHjYUE&t=137)\]

1\. Manufacturer-Provided Screen Printing ICC Profiles

Major screen printing ink manufacturers publish free .icc profiles calibrated to their exact 4-color process ink sets:

* **Avient Specialty Inks (Wilflex / Rutland) — ProSet CMYK Profile:** Built specifically for plastisol 4-color process inks printed through high-mesh screens (such as 305 mesh) on cotton apparel. It pulls back black (K) and magenta saturation to keep prints crisp rather than muddy. \[[1](https://www.youtube.com/watch?v=XSKSkBuDrlI&t=99), [2](https://www.screenprinting.com/blogs/news/how-to-screen-print-cmyk-avient-asi-process-inks)\]  
* **Green Galaxy (Matsui) — Aurora Force CMYK Profile:** Tailored for water-based process inks, compensating for moisture absorption and higher dot gain on textiles and poster stock. \[[1](https://www.youtube.com/watch?v=E5BLDzHjYUE&t=137)\]  
* **Union Ink / International Coatings:** Also distribute process-specific .icc profiles or Photoshop .csf (Color Settings Files) for their plastisol process lines.

2\. Custom Screen Printing Parameters (When No ICC File Exists)

Because every press shop uses different squeegee durometers, mesh tensions, and flash-cure setups, many screen printers generate custom separation rules (in Photoshop's *Custom CMYK* or RIP software like AccuRIP / Separation Studio) using these baseline targets:

* **Dot Gain (TVI):** Set between **20% and 30%** for textiles (higher for porous cotton, lower for poster paper). \[[1](https://www.youtube.com/watch?v=E5BLDzHjYUE&t=137)\]  
* **Total Ink Limit (TIL):** Capped around **200%–240%** (compared to 300% for coated paper) so four wet-on-wet layers of ink don't bleed together or feel like a heavy rubber patch. \[[1](https://www.youtube.com/watch?v=E5BLDzHjYUE&t=137), [2](https://www.paperprintservices.com/inks-colour/cmyk)\]  
* **Black Generation (GCR):** Medium-to-heavy GCR with a lower black ink limit (often **70%–85%**) so the black plate adds detail without overpowering the translucent cyan, magenta, and yellow inks.

3\. Using Screen Printing Profiles in Your Next.js App

Once you download a screen-printing .icc file (or generate one), you can drop it into your Next.js project (e.g., UI/profiles/screenprint-cmyk.icc) and pass it directly to sharp in app/api/upload/route.ts:

ts

```
const profilePath = path.join(process.cwd(), 'profiles', 'screenprint-cmyk.icc');

const cmykImage = sharp(buffer)
  .toColourspace('cmyk')
  .withIccProfile(profilePath);
```

Use code with caution.

Important Caveat: Dark Garments

Standard CMYK ICC profiles only work on **white or very light substrates** because CMYK process inks are translucent. If you are screen printing onto **black or dark garments**, standard CMYK profiles won't work—you must instead add a **White Underbase plate** or use **Simulated Process** (spot-color) separation algorithms.

Would you like to add **configurable separation controls** (like Dot Gain, Total Ink Limit, and Grayscale Film Positive export) to your paiwareprint UI so you can simulate screen-printing behavior without needing a proprietary .icc file first?

You can download free screen printing color profiles directly from ink suppliers, along with standard low-ink-limit .icc profiles from the International Color Consortium (ICC) that work with Node.js sharp.

1\. Screen Printing Ink Supplier Downloads

* **Wilflex & Green Galaxy Process Profiles:** You can download the **Wilflex Process Profile** (Wilflex-Process-Adobe-Profile.csf) and the **Green Galaxy Aurora Force 4 Water-Based Profile** (AF4-Process-Profile.csf) directly from the [ScreenPrinting.com Four Color Process Color Profiles](https://www.screenprinting.com/pages/four-color-process-color-profiles) page. \[[1](https://www.screenprinting.com/pages/four-color-process-color-profiles)\]  
* **Important File Format Note (.csf vs. .icc):** Many apparel ink suppliers distribute .csf (Adobe Color Settings Files) rather than standalone .icc files. While .csf files load directly into Adobe Photoshop, **Node.js sharp requires a standard .icc or .icm binary file** (sharp().withIccProfile('path/to/profile.icc')). \[[1](https://www.screenprinting.com/pages/four-color-process-color-profiles)\]

---

2\. Free .icc Files That Work Directly in sharp

If you want an .icc file you can drop straight into your Next.js profiles/ folder today without extracting or converting Adobe .csf settings:

* **International Color Consortium (ICC) Registry:** Browse and download free, open-licensed CMYK .icc profiles on the [ICC Profile Registry](https://registry.color.org/profile-registry/).  
  * **Best match for screen printing / textiles:** Look for **SNAP 2007** (Newsprint / porous substrate profile) in that registry. Because it uses a **240% Total Area Coverage (TAC) ink limit**, **26% Dot Gain (TVI)**, **Heavy GCR**, and an **80% Max Black** cap, its ink behavior closely mirrors screen printing on uncoated cotton and porous stock.  
  * **Uncoated / High-Ink-Limit Alternatives:** You can also download **GRACoL2013UNC\_CRPC3** (280% TAC, 19–22% dot gain) or **Coated\_Fogra39L\_VIGC\_260** (260% TAC, European standard) from the same table. \[[1](https://registry.color.org/profile-registry/)\]  
*   
* **Print.App Free CMYK ICC Library:** You can also reference standard European and North American print profiles (including **PSO Uncoated** and **Coated FOGRA39**) via the [Print.App ICC Profiles Resource](https://print.app/resources/icc-profiles). \[[1](https://print.app/resources/icc-profiles)\]

---

How to Wire One Into Your App

1. Download an .icc file (such as SNAP2007.icc from the ICC Profile Registry).  
2. Place it at UI/profiles/SNAP2007.icc.  
3. Update app/api/upload/route.ts: \[[1](https://registry.color.org/profile-registry/)\]  
   ts

```
const profilePath = path.join(process.cwd(), 'profiles', 'SNAP2007.icc');
const cmykImage = sharp(buffer)
  .toColourspace('cmyk')
  .withIccProfile(profilePath);
```

   

Would you like to add a **dropdown menu in your UI** so users can switch between different .icc profiles (e.g., *Porous / Textile 240% TAC* vs. *Coated Poster 300% TAC*) when uploading a file?

You can access the direct details and download page for **SNAP\_2007.icc** on the [ICC Registry SNAP\_2007 Profile Page](https://registry.color.org/profile-registry/SNAP_2007). \[[1](https://registry.color.org/profile-registry/SNAP_2007)\]

How to Grab the File

1. Open the [ICC Registry SNAP\_2007 Profile Page](https://registry.color.org/profile-registry/SNAP_2007).  
2. Scroll down to the **Profile** field at the bottom of the specification list and click the **SNAP\_2007.icc** download link. *(Note the underscore in the filename: SNAP\_2007.icc rather than SNAP2007.icc.)*  
3. Save it into UI/profiles/SNAP\_2007.icc and update your sharp path in app/api/upload/route.ts to match: \[[1](https://registry.color.org/profile-registry/SNAP_2007)\]

ts

```
const profilePath = path.join(process.cwd(), 'profiles', 'SNAP_2007.icc');

const cmykImage = sharp(buffer)
  .toColourspace('cmyk')
  .withIccProfile(profilePath);
```

Use code with caution.

*(If you also want to compare a slightly higher 260% ink limit for coated poster stock, **Uncoated\_Fogra47L\_VIGC\_260** and **CGATS21\_CRPC2** are listed right in the same [ICC Profile Registry](https://registry.color.org/profile-registry/) table.)* \[[1](https://registry.color.org/profile-registry/)\]

It says it for: Printing process definition: Web Offset on newsprint / cold-set inks / CTP plates / newsprint paper

**Yes, that is expected.** SNAP\_2007.icc is officially defined for **cold-set web offset on newsprint**, because **the ICC does not maintain an official global standard profile specifically for screen printing.**

In prepress and screen printing, SNAP\_2007.icc is widely used as the closest open-source .icc stand-in because the physical ink-on-substrate behavior is nearly identical:

| Parameter | Screen Printing (Cotton / Textiles) | SNAP\_2007.icc (Newsprint) | Coated Paper (FOGRA39) |
| ----- | ----- | ----- | ----- |
| **Substrate Absorption** | High (ink wicks into fabric fibers) | High (ink wicks into porous paper) | Low (ink sits on top of coating) |
| **Dot Gain (TVI)** | **25% – 30%** | **26%** | **13% – 15%** |
| **Total Ink Limit (TAC)** | **220% – 240%** | **240%** | **300% – 330%** |
| **Black Generation** | Heavy GCR / \~80% Max K | Heavy GCR / 80% Max K | Medium GCR / 95%+ Max K |

Why It Works Well in sharp

If you separate an image using a coated-paper profile like FOGRA39 (300% ink limit) and print it through screens onto a shirt, the four wet layers of ink bleed together and turn shadows muddy. Using SNAP\_2007.icc automatically caps total ink at **240%** and compensates for **26% dot gain**, preventing ink buildup without requiring proprietary RIP software.

Your Two Options for True Screen-Printing Profiles

If you want a profile calibrated strictly for screen-printing inks rather than a newsprint approximation:

1. **Generate a Custom .icc Profile:** Use Adobe Photoshop (*Edit \> Color Settings \> Working Spaces \> CMYK \> Custom CMYK...*), enter your exact screen mesh dot gain (e.g., 25%) and ink limit (220%), and click **Save CMYK...**—which exports a genuine .icc file you can drop straight into UI/profiles/.  
2. **Convert an Ink Supplier's .csf File:** Download the Wilflex or Green Galaxy .csf file from [ScreenPrinting.com](https://www.screenprinting.com/pages/four-color-process-color-profiles), load it into Photoshop's *Color Settings*, and save the CMYK working space out as an .icc file for sharp.

If you don't use Photoshop and want full control over **Dot Gain**, **Total Ink Limit (TAC)**, and **GCR Black Generation** directly inside your Next.js app, I can write a pure TypeScript separation function in route.ts with adjustable sliders in your UI. Let me know if you'd like to build that\!

**You cannot directly convert a .csf file to an .icc file** because they serve different functions in Adobe color management: \[[1](https://community.adobe.com/questions-671/difference-between-icc-and-csf-828335), [2](https://community.adobe.com/questions-585/help-with-importing-color-settings-icc-csf-308399)\]

* **.icc (Color Profile):** Contains the actual color data and mathematical definitions for a specific device or color space (such as sRGB or U.S. Web Coated SWOP v2).  
* **.csf (Color Settings File):** Acts as a preset wrapper that saves your application's Color Management Policies and simply *points* to existing .icc profiles installed on your computer. \[[1](https://community.adobe.com/questions-585/help-with-importing-color-settings-icc-csf-308399), [2](https://community.adobe.com/questions-671/difference-between-icc-and-csf-828335)\]

How to find or extract the .icc profile used in a .csf file

If you were given a .csf file and need the underlying .icc profile(s) it references:

1. **Load the .csf in an Adobe app:** Open Photoshop or Illustrator, go to **Edit \> Color Settings**, click **Load**, and select your .csf file. \[[1](https://community.adobe.com/questions-585/help-with-importing-color-settings-icc-csf-308399)\]  
2. **Check the Working Spaces:** Look at the dropdown menus under **Working Spaces** (RGB, CMYK, Gray, Spot) to see the exact names of the profiles the .csf selected. \[[1](https://community.adobe.com/questions-671/difference-between-icc-and-csf-828335)\]  
3. **Locate the .icc file on your system:** Once you know the profile's name, copy the corresponding .icc (or .icm) file from your operating system's profile folder:  
   * **Windows:** C:\\Windows\\System32\\spool\\drivers\\color  
   * **macOS:** /Library/ColorSync/Profiles or /Users/\[YourUsername\]/Library/ColorSync/Profiles \[[1](https://community.adobe.com/questions-671/difference-between-icc-and-csf-828335)\]

[image1]: <data:image/png;base64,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>