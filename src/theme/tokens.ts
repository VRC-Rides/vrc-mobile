/**
 * Vintage palette mirroring the web app's tokens so the brand reads the same
 * across surfaces. Keep these in sync with vrc-web/src/app/globals.css.
 */
export const palette = {
  bg: "#FAF7F1",
  surface: "#FFFFFF",
  text: "#1A1A1A",
  textMuted: "#5A5A5A",
  border: "#E5E0D6",
  primary: "#7A1F1F",
  primaryFg: "#FFFFFF",
  accent: "#C9A24B",
  danger: "#A1241F",
  success: "#1F6F47",
  // Header / hero background
  headerBg: "#0F0F0F",
  headerFg: "#FFFFFF",
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

export const radius = {
  sm: 6,
  md: 10,
  lg: 16,
  xl: 24,
  pill: 999,
} as const;

export const typography = {
  h1: { fontSize: 28, fontWeight: "700" as const, lineHeight: 34 },
  h2: { fontSize: 22, fontWeight: "700" as const, lineHeight: 28 },
  h3: { fontSize: 18, fontWeight: "600" as const, lineHeight: 24 },
  body: { fontSize: 16, fontWeight: "400" as const, lineHeight: 22 },
  small: { fontSize: 13, fontWeight: "400" as const, lineHeight: 18 },
} as const;
