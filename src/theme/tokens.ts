/**
 * Look A design tokens. Mirrors vrc-web/src/app/globals.css so the brand reads
 * the same across surfaces. White, near-black and neutral grey; oxblood for
 * main actions; gold only for tiny details. No cream.
 */
export const palette = {
  bg: "#FFFFFF",
  surface: "#FFFFFF",
  surfaceAlt: "#F2F3F4",
  text: "#15161A",
  textMuted: "#484B51",
  border: "#DCDDE0",
  primary: "#801E23",
  primaryPressed: "#6A161C",
  primaryFg: "#FFFFFF",
  /** Gold: tiny details only (a badge dot), never fills or text. */
  accent: "#B78B34",
  danger: "#B22424",
  dangerBg: "#F8E5E5",
  success: "#2F6B4F",
  successBg: "#E3F0E9",
  warning: "#A3620F",
  warningBg: "#F8EBD6",
  headerBg: "#FFFFFF",
  headerFg: "#15161A",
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
  lg: 14,
  xl: 24,
  pill: 999,
} as const;

/** Archivo, normal width. Loaded in app/_layout.tsx. */
export const fonts = {
  regular: "Archivo_400Regular",
  medium: "Archivo_500Medium",
  semibold: "Archivo_600SemiBold",
  bold: "Archivo_700Bold",
} as const;

export const typography = {
  h1: { fontFamily: fonts.bold, fontSize: 28, lineHeight: 36 },
  h2: { fontFamily: fonts.semibold, fontSize: 22, lineHeight: 30 },
  h3: { fontFamily: fonts.semibold, fontSize: 18, lineHeight: 25 },
  body: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 24 },
  bodyStrong: { fontFamily: fonts.semibold, fontSize: 16, lineHeight: 24 },
  small: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 20 },
  smallStrong: { fontFamily: fonts.semibold, fontSize: 14, lineHeight: 20 },
  /** Minimum size, for tiny chips and captions only. */
  caption: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 18 },
  price: {
    fontFamily: fonts.bold,
    fontSize: 16,
    lineHeight: 24,
    fontVariant: ["tabular-nums"] as "tabular-nums"[],
  },
} as const;

/** One soft shadow for cards. */
export const shadow = {
  card: {
    shadowColor: "#15161A",
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
} as const;
