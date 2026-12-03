# Clipy Pro

Vertical GTA 6 clip studio — web app. Upload facecam + gameplay, pick exactly 5 moments (20–40s each), render 9:16 MP4s with facecam on top and gameplay on bottom, burn in optional Hinglish/English SRT captions, and download.

## Stack
- Next.js 14 (App Router), TypeScript, Tailwind CSS
- FFmpeg.wasm — video renders entirely in the browser (no server, no FFmpeg install needed)
- Deploy target: Vercel (static export)

## Folder structure
```
Clipy Pro/
├── package.json
├── vercel.json
├── next.config.js
├── tsconfig.json
├── tailwind.config.ts
├── postcss.config.js
├── next-env.d.ts
├── .gitignore
├── README.md
├── src/
│   ├── app/
│   │   ├── layout.tsx
│   │   ├── globals.css
│   │   └── page.tsx        # main UI + render logic
│   └── lib/
│       └── ffmpeg.ts        # FFmpeg.wasm service
```

## Local development
```bash
cd "C:/Users/utkar/Desktop/Clipy Pro"
npm install
npm run dev
# open http://localhost:3000
```

## Build
```bash
npm run build
```

## Deploy to Vercel
1. Push this folder to a GitHub repo.
2. Go to https://vercel.com → Add New Project → import the repo.
3. Framework preset: Next.js (auto-detected).
4. Click Deploy. No build command changes needed (`vercel.json` already sets `npm run vercel-build`).
5. Your site will be live on a `.vercel.app` domain.

## How it works (port of the original Streamlit app)
- **Step 1:** Upload facecam + gameplay videos (separate) or one combined video.
- **Step 2:** Enter exactly 5 moments — start, end, filename, optional clip-relative SRT.
- **Step 3:** Choose 1080×1920 or 720×1280, then Render.
- FFmpeg.wasm runs the same vstack/scale/crop/subtitles filter chain as the original `app.py`, entirely client-side.
- Rendered clips appear with download links.

## Notes
- FFmpeg.wasm loads the core from a CDN on first render (one-time ~15–20 MB download).
- Large/long source videos use browser RAM; keep source clips reasonable in length.
- If a filter isn't supported by the wasm build, the app shows the equivalent ffmpeg command you can run locally.
