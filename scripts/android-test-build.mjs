// One command for a local Android test build (not Expo Go).
//   npm run android:test-build   release APK, JS bundled, points at the local API, debug-signed
//   npm run android:dev-build    debug dev-client APK for fast work with Metro
//   npm run android:staging-build  release APK for the private QA test site qa.vrcrides.com (HTTPS only). Needs
//     EXPO_PUBLIC_STAGING_KEY (the site's access key, from AWS SSM /vrcrides/staging/staging-access-key).
// Needs JDK 17 and the Android SDK (ANDROID_HOME or ANDROID_SDK_ROOT). Nothing here is for production:
// plain HTTP is allowed only because VRC_ALLOW_CLEARTEXT=1 is set for these builds.
import { execSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";

const mode = ["dev", "staging"].includes(process.argv[2]) ? process.argv[2] : "test";
const staging = mode === "staging";
if (staging && !process.env.EXPO_PUBLIC_STAGING_KEY) {
  throw new Error("Set EXPO_PUBLIC_STAGING_KEY to the test site's access key (never commit it).");
}
const root = path.resolve(import.meta.dirname, "..");
// Windows stops at 260-character paths and the native build (CMake) goes past it in a deep folder.
// Keep the project in a short folder such as C:\\a when you build on Windows.
if (process.platform === "win32" && root.length > 12) {
  throw new Error(`The project path is too long for the native build (${root.length} characters). Move it to a short folder such as C:\\a.`);
}
const android = path.join(root, "android");
const apiUrl = process.env.EXPO_PUBLIC_API_BASE_URL ?? (staging ? "https://api.qa.vrcrides.com" : "http://10.0.2.2:8010");
// Payouts, help and legal pages open the website; 127.0.0.1 would be the emulator itself.
const webUrl = process.env.EXPO_PUBLIC_WEB_BASE_URL ?? (staging ? "https://qa.vrcrides.com" : "http://10.0.2.2:3010");
const outDir = path.resolve(process.env.VRC_BUILDS_DIR ?? path.join(root, "..", "builds"));

const sdk =
  process.env.ANDROID_HOME ??
  process.env.ANDROID_SDK_ROOT ??
  path.join(process.env.LOCALAPPDATA ?? path.join(homedir(), "AppData", "Local"), "Android", "Sdk");
if (!existsSync(sdk)) throw new Error(`Android SDK not found at ${sdk}. Set ANDROID_HOME.`);

const env = {
  ...process.env,
  ANDROID_HOME: sdk,
  ANDROID_SDK_ROOT: sdk,
  EXPO_PUBLIC_API_BASE_URL: apiUrl,
  EXPO_PUBLIC_WEB_BASE_URL: webUrl,
  EXPO_PUBLIC_ENVIRONMENT: staging ? "staging" : "development",
  VRC_ALLOW_CLEARTEXT: staging ? "0" : "1",
  CI: "1",
  ...(process.platform === "win32" ? { VRC_CXX_DIR: "C:/cx" } : {}),
  SENTRY_DISABLE_AUTO_UPLOAD: "true", // no source map upload from a local test build
};
const run = (cmd, cwd = root) => execSync(cmd, { cwd, env, stdio: "inherit" });

// Prebuild rewrites the "android" and "ios" scripts in package.json; put the file back as it was.
const pkgPath = path.join(root, "package.json");
const pkgBefore = readFileSync(pkgPath);
run("npx expo prebuild -p android --clean --no-install");
writeFileSync(pkgPath, pkgBefore);
// Point Gradle at the SDK without writing a machine path into anything that is committed (android/ is ignored).
writeFileSync(path.join(android, "local.properties"), `sdk.dir=${sdk.replace(/\\/g, "/")}\n`);
const abis = process.env.VRC_ABIS ?? "x86_64";
const gradlew = process.platform === "win32" ? ".\\gradlew.bat" : "./gradlew";
const task = mode === "dev" ? "assembleDebug" : "assembleRelease";
// Skip the release lint check: it tries to fetch a Stripe-only Google Pay dependency that is not public.
const skipLint = mode === "dev" ? "" : " -x lintVitalAnalyzeRelease -x lintVitalReportRelease -x lintVitalRelease";
run(`${gradlew} ${task}${skipLint} -PreactNativeArchitectures=${abis}`, android);

const variant = mode === "dev" ? "debug" : "release";
const apk = path.join(android, "app", "build", "outputs", "apk", variant, `app-${variant}.apk`);
if (!existsSync(apk)) throw new Error(`APK not found at ${apk}`);

if (mode === "dev") {
  console.log(`\nDev client APK: ${apk}`);
} else {
  const product = staging ? "VRC-Rides-QA" : "VRC-Rides";
  const version = JSON.parse(execSync("npx expo config --json", { cwd: root, env }).toString()).version;
  mkdirSync(outDir, { recursive: true });
  const taken = readdirSync(outDir)
    .map((f) => f.match(new RegExp(`^${product}-${version.replaceAll(".", "\\.")}-v(\\d+)\\.apk$`)))
    .filter(Boolean)
    .map((m) => Number(m[1]));
  const n = (taken.length ? Math.max(...taken) : 0) + 1;
  const base = `${product}-${version}-v${n}`;
  copyFileSync(apk, path.join(outDir, `${base}.apk`));
  const sha = (cmd) => { try { return execSync(cmd, { cwd: root }).toString().trim(); } catch { return "unknown"; } };
  const sdkVersion = JSON.parse(execSync("npx expo config --json", { cwd: root, env }).toString()).sdkVersion;
  writeFileSync(
    path.join(outDir, `${base}.txt`),
    [
      `VRC Rides ${staging ? "QA test-site" : "test"} build ${base}`,
      `Commit: ${sha("git rev-parse --short HEAD")}${sha("git status --porcelain") ? " (with local changes)" : ""}`,
      `Expo SDK: ${sdkVersion}`,
      staging ? `API address: ${apiUrl}` : `API address: ${apiUrl} (the emulator's name for this computer)`,
      `Web address (payouts, help, legal pages): ${webUrl}`,
      staging
        ? `Signed with the debug keystore. HTTPS only. App id com.vrcrides.app.staging. Not for real phones of customers.`
        : `Signed with the debug keystore. Plain HTTP allowed. For local testing only.`,
      `Built: ${new Date().toISOString().slice(0, 10)}`,
      "",
    ].join("\n"),
  );
  console.log(`\nTest build: ${path.join(outDir, base)}.apk`);
}
