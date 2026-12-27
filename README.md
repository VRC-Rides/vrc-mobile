# VRC Rides — Mobile

Native iOS + Android app for VRC Rides, built with **Expo SDK 58**, **React Native**, **TypeScript**, and **Expo Router** (file-based routing). It talks to the same backend as the web app (`vrc-backend`).

## What it covers

One account rents, lists, sells and buys (USA and Canada; prices in USD or CAD from the car's country).

- **Explore** (public): Rent / Buy switch with city, era, country and max-price filters.
- **Car page**: photos, owner, rules, cancellation policy, dates in the car's time zone, live price
  breakdown, instant book or request to book.
- **Checkout**: Stripe Payment Sheet; the server confirms the booking.
- **Trips**: Renting and My cars. Owners accept or decline requests; both sides see the trip page with
  cancel preview (exact refund first), check-in/out with photos, reviews and messages.
- **Buy & sell**: offers made, offers received with accept / counter / decline, contact details after
  acceptance; my sale listings. Sales are introductions only: no payment in the app.
- **Messages** about a booking or a car for sale.
- **Account**: licence and owner-verification status, my cars, links to the web for longer forms.

Longer forms open the web app (`EXPO_PUBLIC_WEB_BASE_URL`): the guided "List my car" flow, sale-listing
editing, document uploads for identity, and Stripe payouts setup.

## Architecture

```
app/
├── _layout.tsx               # StripeProvider + AuthProvider + Stack
├── index.tsx                 # landing
├── (auth)/login | signup     # one signup, US or Canada
├── (tabs)/explore | trips | market | inbox | account
├── vehicle/[id]              # car to rent + booking
├── listing/[id]              # car for sale + offer
├── booking/payment           # Stripe Payment Sheet
├── booking/[id]              # trip page (renter and owner)
└── messages/[id]             # conversation
src/
├── api/client.ts             # fetch wrapper, JWT header, refresh, ApiError
├── api/vrc.ts                # typed API (mobile subset of vrc-web/src/lib/vrc.ts)
├── auth/                     # AuthContext (route guard), SecureStore tokens
├── components/               # UI kit, cards, price lines, trip panels
├── hooks/useLoad.ts          # load / action state
└── lib/format.ts             # money (US$ / CA$), local dates, status labels
```

## Auth model

Mobile uses **header JWT** via the backend's legacy `/api/token/` + `/api/token/refresh/` endpoints (not the cookie endpoints the web uses). Tokens live in:
- iOS: Keychain (`expo-secure-store`)
- Android: EncryptedSharedPreferences (`expo-secure-store`)
- Web (Expo for Web dev): in-memory only

`src/api/client.ts` automatically attaches `Authorization: Bearer <access>` on every request and runs a **single-flight refresh** on 401. If refresh fails, the user is dropped and the route guard in `AuthContext` redirects to `/(auth)/login?reason=expired`.

## Prerequisites

- **Node 20+** (recommended 22)
- **npm 10+** (or yarn / pnpm if you prefer; lockfile uses npm)
- **Expo CLI** comes via `npx expo`, no global install needed
- For native dev builds: **Xcode** (iOS) and/or **Android Studio**
- A running **vrc-backend** instance (see ../vrc-backend/README.md)

## Setup

```bash
cd vrc-mobile
npm install
cp .env.example .env
```

Edit `.env`:

| Variable | Notes |
|---|---|
| `EXPO_PUBLIC_API_BASE_URL` | iOS sim: `http://127.0.0.1:8000`. Android emulator: `http://10.0.2.2:8000`. Physical device: your LAN IP, e.g. `http://192.168.1.20:8000`. |
| `EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY` | `pk_test_...` (test mode) or `pk_live_...` (production). Get from the Stripe dashboard. |
| `EXPO_PUBLIC_STRIPE_MERCHANT_IDENTIFIER` | Apple Pay merchant id; must also be configured in `app.config.ts`. |
| `EXPO_PUBLIC_ENVIRONMENT` | `development`, `staging` or `production`. Anything but `production` shows a TEST badge. |
| `EXPO_PUBLIC_EAS_PROJECT_ID` | EAS project id; needed for push tokens (push is skipped when empty). |

> The same values live in `extra` of `app.config.ts` — env wins when both exist.

## Run

```bash
# Expo Go (fastest, but Stripe Payment Sheet requires a dev build — see below)
npm run start

# iOS simulator (requires Xcode)
npm run ios

# Android emulator (requires Android Studio + a running AVD)
npm run android

# Web (for quick UI iteration — Stripe Payment Sheet and SecureStore are limited)
npm run web
```

### Android test build (not Expo Go)

The app uses native modules (Stripe, notifications, camera, secure storage), so test it as a real build.
Needs JDK 17 and the Android SDK (`ANDROID_HOME`).

```bash
npm run android:test-build   # release APK, JS bundled, API at http://10.0.2.2:8010, debug-signed
npm run android:dev-build    # debug dev-client APK, for fast work with Metro (npm start)
```

`android:test-build` runs `expo prebuild --clean` (the `android/` folder is generated and not in git), then
`gradlew assembleRelease`, and copies the APK to `../builds/VRC-Rides-<version>-v<n>.apk` with a short `.txt`
note (commit, SDK, API address, date). Set `VRC_BUILDS_DIR` to put it elsewhere and `EXPO_PUBLIC_API_BASE_URL`
to use another API. Plain HTTP is allowed only in these builds (`VRC_ALLOW_CLEARTEXT=1`, ignored when
`EXPO_PUBLIC_ENVIRONMENT=production`). Install on an emulator with `adb -s <device> install -r <apk>`.
There is no Stripe test key in this setup, so payment is simulated on the test build.

Cloud builds use **EAS Build** (`eas build --profile development --platform android`).

## End-to-end test flow

Backend: `python manage.py seed_demo_data` in `vrc-backend` creates demo accounts and two 1977 cars
(see that README for the logins).

1. Create an account (or log in), open **Explore**, pick a car, choose dates and book.
2. On checkout, pay with Stripe test card `4242 4242 4242 4242`, any future date, any CVC.
3. The trip page shows **Confirmed** once the backend has the payment (webhook or status check).
4. Switch Explore to **Buy**, open a car for sale and send an offer; answer it from the seller account
   under **Buy & sell**.

## TypeScript

Strict mode is on with `noUncheckedIndexedAccess`. Checks (also run in CI):

```bash
npm run typecheck
npm run lint
npm run export   # bundles Android and iOS into dist/
```

## Not in the app yet

- Push notifications (`expo-notifications` plus a backend endpoint for device tokens).
- Crash reporting: add `@sentry/react-native` (`src/lib/sentry.ts` is the hook point).
- Native forms for listing a car, sale listings, identity uploads and payouts (these open the web).
- Maps for car locations.

`package.json` pins `@react-navigation/*` to the SDK 52 line with `overrides`, and lists `query-string`
directly because `expo-router` 4 uses it without declaring it.
