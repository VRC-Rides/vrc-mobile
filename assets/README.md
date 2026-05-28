# Mobile build assets

This directory should hold the brand assets the Expo build pipeline picks up.
Until they're added, `app.json` does not reference them and Expo will use its
default placeholders — fine for development, **not** acceptable for app-store
submission.

## What you need

| File | Size | Notes |
|---|---|---|
| `icon.png` | 1024×1024 | iOS + Android app icon. Solid background, no transparency. |
| `adaptive-icon.png` | 1024×1024 | Android adaptive-icon foreground. ~432px safe zone in the center. |
| `splash.png` | 1242×2436 (iPhone 12 Pro Max-ish) | Splash screen. Centered logo on `#0f0f0f` works with the configured backgroundColor. |
| `favicon.png` | 48×48 or 64×64 | Used by `expo start --web`. |

## How to add them

1. Drop the four PNGs into this directory (filenames exactly as above).
2. Re-enable the references in `app.json`:
   ```json
   "icon": "./assets/icon.png",
   "splash": {
     "image": "./assets/splash.png",
     "resizeMode": "contain",
     "backgroundColor": "#0f0f0f"
   },
   "android": {
     "adaptiveIcon": {
       "foregroundImage": "./assets/adaptive-icon.png",
       "backgroundColor": "#0f0f0f"
     }
   },
   "web": { "favicon": "./assets/favicon.png" }
   ```
3. Run `npx expo prebuild --clean` if you've already prebuilt; Expo bakes
   icons into the native projects.

## Tip

If you have a single 1024×1024 source PNG, `npx expo-cli generate-icon` (legacy
CLI) or third-party tools like [appicon.co](https://www.appicon.co) can
generate the variant set in one shot.
