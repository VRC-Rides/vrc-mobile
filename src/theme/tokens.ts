/**
 * Design tokens. Mirror the website (vrc-web globals.css): white, near-black,
 * neutral light grey, oxblood, tiny touches of gold. No cream, no gradients.
 */
export const palette = {
  bg: "#FFFFFF",
  surface: "#FFFFFF",
  surfaceAlt: "#F3F3F4",
  text: "#1B1715",
  textMuted: "#5D5551",
  border: "#D9D3CD",
  /** Oxblood panels (hero, welcome, booking card top edge). */
  panel: "#5A1217",
  panelText: "#FFFFFF",
  panelMuted: "#F3E4DF",
  /** Oxblood buttons. */
  primary: "#7D1A20",
  primaryPressed: "#5A1217",
  primaryFg: "#FFFFFF",
  /** Gold: tiny details only (a thin rule), never fills or text. */
  accent: "#D9B36C",
  danger: "#A32020",
  dangerBg: "#F8E5E5",
  success: "#2F6B4F",
  successBg: "#E3F0E9",
  warning: "#8A5410",
  warningBg: "#F8EBD6",
  headerBg: "#FFFFFF",
  headerFg: "#1B1715",
  footerBg: "#1B1715",
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

/** Nearly square corners. */
export const radius = {
  sm: 2,
  md: 3,
  lg: 3,
  xl: 3,
  pill: 3,
} as const;

/** Archivo for text, Besley (medium) for headings. Loaded in app/_layout.tsx. */
export const fonts = {
  regular: "Archivo_400Regular",
  medium: "Archivo_500Medium",
  semibold: "Archivo_600SemiBold",
  bold: "Archivo_700Bold",
  heading: "Besley_500Medium",
} as const;

/** Android cuts the top of Besley's first line at large font sizes; the top padding keeps it whole. */
export const typography = {
  h1: { fontFamily: fonts.heading, fontSize: 28, lineHeight: 36, paddingTop: 6, letterSpacing: -0.4 },
  h2: { fontFamily: fonts.heading, fontSize: 22, lineHeight: 29, paddingTop: 5, letterSpacing: -0.3 },
  h3: { fontFamily: fonts.heading, fontSize: 18, lineHeight: 24, paddingTop: 4, letterSpacing: -0.2 },
  body: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 24 },
  bodyStrong: { fontFamily: fonts.semibold, fontSize: 16, lineHeight: 24 },
  small: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 20 },
  smallStrong: { fontFamily: fonts.semibold, fontSize: 14, lineHeight: 20 },
  /** Minimum size, for tiny chips and captions only. */
  caption: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 18 },
  price: {
    fontFamily: fonts.semibold,
    fontSize: 16,
    lineHeight: 24,
    fontVariant: ["tabular-nums"] as "tabular-nums"[],
  },
} as const;
