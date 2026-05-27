# VRC Rides — Mobile

Native iOS + Android app for VRC Rides, built with **Expo SDK 52**, **React Native**, **TypeScript**, and **Expo Router** (file-based routing). It talks to the same backend as the web app (`vrc-backend`).

## What it covers

- **Auth** — login, signup (customer), persistent session in iOS Keychain / Android EncryptedSharedPreferences via `expo-secure-store`. Auto-refresh on 401 with single-flight de-dup.
- **Discovery** — public vehicle list (filterable by city), vehicle detail with image gallery.
- **Booking flow** — request (package + dates with suggested available slots) → confirm (server creates the Booking with atomic conflict check) → payment.
- **Payments** — Stripe **Payment Sheet** (Apple Pay / Google Pay / card) for US flows. Razorpay regions surface a fallback with a clear handoff (full native Razorpay SDK requires a bare workflow build).
- **Customer dashboard** — bookings list, booking detail, account profile + sign-out.

## Architecture

```
app/                           # expo-router pages
├── _layout.tsx               # StripeProvider + AuthProvider + Stack root
├── index.tsx                 # landing
├── (auth)/login | signup     # modal auth screens
├── (tabs)/browse | bookings | account
├── vehicle/[id]              # vehicle detail
├── booking/request           # step 1: pick package + dates
├── booking/confirm           # step 2: create booking server-side
├── booking/payment           # step 3: Stripe Payment Sheet
└── booking/[id]              # booking detail (post-payment)

src/
├── api/
│   ├── client.ts             # fetch wrapper, JWT header, refresh + ApiError
│   ├── auth.ts               # /api/token/, /api/auth/me/, /api/auth/register/
│   ├── vehicles.ts           # list, get, available_slots
│   ├── bookings.ts           # create, list, get, list packages
│   └── payments.ts           # create payment + idempotency key
├── auth/
│   ├── AuthContext.tsx       # provider + route guard
│   └── storage.ts            # SecureStore tokens (web falls back to memory)
├── components/               # Button, TextField, Screen, VehicleCard, ErrorState
├── theme/tokens.ts           # palette/spacing/radius/typography (matches web)
└── types/api.ts              # backend DTOs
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
| `EXPO_PUBLIC_STRIPE_MERCHANT_IDENTIFIER` | Apple Pay merchant id; must also be configured in `app.json`. |

> The same values can be set in `app.json` under `expo.extra` — env wins when both exist.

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

### Stripe and dev builds

`@stripe/stripe-react-native` ships native code (Apple Pay / Google Pay). **Expo Go cannot run it** — you need a **development build**:

```bash
npx expo install --check
npx expo prebuild --clean   # generates ios/ and android/ from app.json
npx expo run:ios            # or npx expo run:android
```

Or use **EAS Build** without local Xcode/Android Studio:

```bash
npm install -g eas-cli
eas login
eas build --profile development --platform ios     # or android
```

The first run takes a while; subsequent runs are fast. After that, `npm run start` connects the JS bundle to your dev build automatically.

## End-to-end test flow

Backend: `make seed-demo` in `vrc-backend` creates demo accounts.

1. Sign in as `customer@vrcrides.com / Customer@123` (or create a new account).
2. Go to **Browse** → tap a vehicle → **Request booking**.
3. Pick a package + dates (or tap a suggested slot) → **Continue to confirm**.
4. Confirm — backend creates the Booking with the atomic conflict check and server-authoritative total.
5. Payment screen opens → tap **Pay now** → Stripe Payment Sheet appears.
6. Use Stripe test card `4242 4242 4242 4242`, any future date, any CVC, any postal code.
7. After success, you land on the booking detail. The booking moves to **confirmed** once Stripe's `payment_intent.succeeded` webhook reaches the backend.

> If the backend is on a different machine, configure the Stripe webhook to point at your tunnel (e.g. `stripe listen --forward-to localhost:8000/api/webhooks/stripe/`).

## TypeScript

Strict mode is on with `noUncheckedIndexedAccess`. Run:

```bash
npm run typecheck
```

## What's intentionally missing (next-up)

- **Host flows** — vehicle CRUD + image upload (`expo-image-picker`) + KYC submit.
- **Admin flows** — KYC approval, booking management.
- **Razorpay native SDK** — currently a fallback screen; needs `react-native-razorpay` and a bare-workflow custom dev client.
- **Push notifications** — `expo-notifications`. Backend would need an endpoint to register the Expo push token per device.
- **Deep links** for resuming bookings after payment redirects.
- **Maps** — `react-native-maps` for vehicle locations.
- **Sentry** — `sentry-expo` for crash reporting.
- **i18n / currency formatting** — currently hard-coded USD/INR labels.

Wire each as the product needs them.

## Repository

Local: created under `c:/Users/srini/OneDrive/Documents/VRC Rides/vrc-mobile`. Git is initialized but there's no remote yet. To push:

```bash
git add .
git commit -m "feat: initial scaffold"
git remote add origin https://github.com/VRC-Rides/vrc-mobile.git
git push -u origin main
```

(The GitHub repo `VRC-Rides/vrc-mobile` needs to exist first; create it from the GitHub UI or `gh repo create VRC-Rides/vrc-mobile --public`.)
