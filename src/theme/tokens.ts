import { useMemo } from "react";
import { StyleSheet, useWindowDimensions, type ImageStyle, type TextStyle, type ViewStyle } from "react-native";

/**
 * Design tokens. Colours and font names are fixed. Every SIZE (text, line height, space,
 * radius, icon, button, field) comes from one base size worked out from the window width,
 * with the same formula as the design's app.css:  html{font-size:calc(79.3% + .853vw)}.
 * The width used is the shorter side of the window, so turning a phone or tablet on its side
 * keeps the upright sizes and uses the extra width for layout (more cards, side by side)
 * instead of blowing the text up. Split screen and folding still change it at once.
 * Nothing else in app/ or src/ may write a fixed font size (npm run lint checks this).
 */
export const palette = {
  bg: "#FFFFFF",
  surface: "#FFFFFF",
  surfaceAlt: "#F3F3F4",
  text: "#1B1715",
  textMuted: "#5D5551",
  border: "#DEDAD6",
  /** Fields, outline buttons, search row. */
  borderStrong: "#8B837E",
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

/** Archivo for text, Besley (medium) for headings. Loaded in app/_layout.tsx. */
export const fonts = {
  regular: "Archivo_400Regular",
  medium: "Archivo_500Medium",
  semibold: "Archivo_600SemiBold",
  bold: "Archivo_700Bold",
  heading: "Besley_500Medium",
} as const;

/** Small floor so text stays readable on the smallest phones. There is no upper limit. */
const MIN_BASE = 14;

/** 1 rem in px for a window width in dp: 79.3% of 16px plus .853vw, as in app.css. */
/** Smallest comfortable touch target, in points. */
export const MIN_TAP = 44;

/** Extra reach on each side that lifts a control of this size to the minimum touch size. */
export function tapSlop(size: number): number {
  return Math.max(0, Math.ceil((MIN_TAP - size) / 2));
}

export function baseSize(width: number): number {
  return Math.max(MIN_BASE, 0.793 * 16 + 0.00853 * width);
}

/** Wider than this (in rem of the default 16px) phones on their side and tablets switch layouts, as in app.css. */
const WIDE_AT = 42 * 16;

export function makeTokens(width: number, height: number) {
  const rem = baseSize(Math.min(width, height));
  const r = (n: number): number => n * rem;
  const heading = (size: number, line: number) => ({
    fontFamily: fonts.heading,
    fontSize: r(size),
    lineHeight: r(size * line),
    // Android cuts the top of Besley's first line at large font sizes; the top padding keeps it whole.
    paddingTop: r(size * 0.2),
    letterSpacing: r(size * -0.015),
  });
  const text = (family: string, size: number, line: number) => ({
    fontFamily: family,
    fontSize: r(size),
    lineHeight: r(size * line),
  });
  return {
    width,
    height,
    rem,
    /** rem to px */
    px: r,
    wide: width >= WIDE_AT,
    spacing: {
      xs: r(0.25),
      sm: r(0.5),
      md: r(1),
      lg: r(1.5),
      xl: r(2),
      xxl: r(3),
    },
    /** Page side padding (--g in app.css). */
    gutter: r(1.25),
    radius: { sm: r(0.1875), md: r(0.1875), lg: r(0.1875), xl: r(0.1875), pill: r(0.1875) },
    icon: r(1.45),
    iconSmall: r(1.25),
    /** Square Back and Save buttons over the car photo. */
    square: Math.max(r(2.75), MIN_TAP),
    badgeLogo: r(3.25),
    /** Minimum height of a tappable control (button, field, row). */
    control: Math.max(r(2.75), MIN_TAP),
    controlTall: Math.max(r(3), MIN_TAP),
    multiline: r(6),
    typography: {
      h1: heading(1.25, 1.2),
      h2: heading(1.0625, 1.2),
      h3: heading(0.9688, 1.2),
      body: text(fonts.regular, 0.9375, 1.42),
      bodyStrong: text(fonts.semibold, 0.9375, 1.42),
      small: text(fonts.regular, 0.8125, 1.4),
      smallStrong: text(fonts.semibold, 0.8125, 1.4),
      caption: text(fonts.medium, 0.75, 1.35),
      /** The TEST label: stays small. */
      micro: text(fonts.semibold, 0.6875, 1.3),
      tab: text(fonts.medium, 0.69, 1.25),
      tabOn: text(fonts.semibold, 0.69, 1.25),
      button: text(fonts.semibold, 0.9375, 1.3),
      price: {
        ...text(fonts.semibold, 0.9375, 1.42),
        fontVariant: ["tabular-nums"] as "tabular-nums"[],
      },
      priceLarge: {
        ...text(fonts.semibold, 1.0625, 1.3),
        fontVariant: ["tabular-nums"] as "tabular-nums"[],
      },
    },
  };
}

export type Tokens = ReturnType<typeof makeTokens>;

/** Sizes for the current window. Updates at once on rotation, fold or split screen. */
export function useTokens(): Tokens {
  const { width, height } = useWindowDimensions();
  return useMemo(() => makeTokens(width, height), [width, height]);
}

type Styles = Record<string, ViewStyle | TextStyle | ImageStyle>;

/** StyleSheet built from the tokens; rebuilt only when the window size changes. */
export function makeStyles<T extends Styles>(factory: (t: Tokens) => T): () => T {
  return function useStyles(): T {
    const t = useTokens();
    return useMemo(() => StyleSheet.create(factory(t)) as T, [t]);
  };
}
