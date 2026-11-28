# Build & Installation Instructions

## Running & Building in This Web Workspace

```bash
npm install
npm run lint     # TypeScript type-check (tsc --noEmit)
npm run build    # Production Vite bundle + PWA service worker in dist/
npm run dev      # Local dev server on port 3000
```

## Installing on Android Devices

### Option 1: Ready-to-Install `.APK` via GitHub Actions (Zero Local Setup)
1. Push this repository to **GitHub** (`main` or `master` branch).
2. Open the **Actions** tab in your GitHub repository, select **Build Android APK** (`.github/workflows/android-apk.yml`), and click **Run workflow** (or wait for the automatic push build to finish).
3. Scroll down to **Artifacts** on the completed workflow page and click **`NIGHTFALL-ECLIPSE-debug-apk`** to download the ZIP file.
4. Extract the ZIP archive to obtain **`app-debug.apk`**, transfer/open it on your Android phone, allow **Install unknown apps** when prompted, and tap **Install**.

### Option 2: Local Capacitor APK Build (Node.js 22+ & JDK 21 & Android SDK)
```bash
npm install
npm run apk:build
```
- To sync web changes into an existing `android/` folder: `npm run apk:sync`
- Generated APK path: `android/app/build/outputs/apk/debug/app-debug.apk`

### Option 3: Instant Fullscreen App Install (PWA — Browser)
Open the app URL in **Android Chrome** and tap **"Download Android APK"** / **"Install App on Device"** from the Title Screen to install **NIGHTFALL: ECLIPSE** as a standalone fullscreen offline-capable Android app with multi-touch controls and Sony DualSense / Xbox controller support.
