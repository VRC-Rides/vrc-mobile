import type { ExpoConfig } from "expo/config";

/**
 * Dynamic Expo config. Environment-specific values come from EXPO_PUBLIC_* variables
 * (set per profile in eas.json, or in .env for local work); nothing secret belongs here.
 */
const env = process.env;
const environment = env.EXPO_PUBLIC_ENVIRONMENT ?? "development";
const suffix = environment === "production" ? "" : environment === "staging" ? " (QA)" : " (Dev)"; // "staging" = the QA test site
const idSuffix = environment === "production" ? "" : `.${environment}`;
// Plain HTTP is allowed only in the local test build (npm run android:test-build sets this); never in production.
const allowCleartext = env.VRC_ALLOW_CLEARTEXT === "1" && environment !== "production";
const shortCxxDir = env.VRC_CXX_DIR; // set by the Windows test build only
const projectId = env.EXPO_PUBLIC_EAS_PROJECT_ID ?? "";

const config: ExpoConfig = {
  name: `VRC Rides${suffix}`,
  slug: "vrc-rides",
  scheme: "vrcrides",
  version: "0.1.0",
  orientation: "default",
  userInterfaceStyle: "automatic",
  icon: "./assets/icon.png",
  assetBundlePatterns: ["**/*"],
  ios: {
    supportsTablet: true,
    bundleIdentifier: `com.vrcrides.app${idSuffix}`,
    buildNumber: "1",
    infoPlist: { ITSAppUsesNonExemptEncryption: false },
  },
  android: {
    package: `com.vrcrides.app${idSuffix}`,
    versionCode: 1,
    adaptiveIcon: {
      foregroundImage: "./assets/adaptive-icon.png",
      backgroundColor: "#5A1217",
    },
    intentFilters: [
      {
        action: "VIEW",
        autoVerify: false,
        data: [
          { scheme: "https", host: "qa.vrcrides.com", pathPrefix: "/trip/" },
          { scheme: "https", host: "vrcrides.com", pathPrefix: "/trip/" },
        ],
        category: ["BROWSABLE", "DEFAULT"],
      },
    ],
    permissions: ["CAMERA", "READ_MEDIA_IMAGES", "POST_NOTIFICATIONS", "ACCESS_COARSE_LOCATION"],
    blockedPermissions: ["RECORD_AUDIO"],
  },
  web: { bundler: "metro", favicon: "./assets/favicon.png" },
  plugins: [
    "expo-router",
    "expo-secure-store",
    [
      "expo-build-properties",
      {
        android: {
          usesCleartextTraffic: allowCleartext,
          // The Stripe module refers to its Google Pay card-push classes, which are not shipped. We do not use them.
          extraProguardRules: "-dontwarn com.stripe.android.pushProvisioning.**",
        },
      },
    ],
    [
      "expo-splash-screen",
      { image: "./assets/splash-icon.png", resizeMode: "contain", backgroundColor: "#5A1217", imageWidth: 200 },
    ],
    "expo-document-picker",
    ["expo-location", { locationWhenInUsePermission: "VRC Rides uses your location to show cars near you and how far they are." }],
    [
      "@stripe/stripe-react-native",
      { merchantIdentifier: "merchant.com.vrcrides.app", enableGooglePay: true },
    ],
    [
      "expo-image-picker",
      {
        photosPermission:
          "VRC Rides uses your photos for car listings, documents, and trip check-in and check-out records.",
        cameraPermission:
          "VRC Rides uses the camera to photograph your car, your documents and trip check-in and check-out records.",
        microphonePermission: false,
      },
    ],
    [
      "expo-notifications",
      {
        icon: "./assets/notification-icon.png",
        color: "#7D1A20",
      },
    ],
    "@sentry/react-native",
    ...(shortCxxDir ? [["./plugins/shortCxxDir", { dir: shortCxxDir }] as [string, { dir: string }]] : []),
  ],
  experiments: { typedRoutes: true },
  extra: {
    apiBaseUrl: env.EXPO_PUBLIC_API_BASE_URL ?? "http://127.0.0.1:8000",
    webBaseUrl: env.EXPO_PUBLIC_WEB_BASE_URL ?? "http://127.0.0.1:3000",
    stripePublishableKey: env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? "",
    stripeMerchantIdentifier: env.EXPO_PUBLIC_STRIPE_MERCHANT_IDENTIFIER ?? "merchant.com.vrcrides.app",
    stagingKey: env.EXPO_PUBLIC_STAGING_KEY ?? "",
    environment,
    eas: projectId ? { projectId } : {},
  },
  updates: projectId ? { url: `https://u.expo.dev/${projectId}` } : undefined,
  runtimeVersion: { policy: "appVersion" },
};

export default config;
