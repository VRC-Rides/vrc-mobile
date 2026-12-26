import { PixelRatio } from "react-native";

import { mediaUrl } from "@/api/vrc";

interface ApiPhoto {
  url?: string;
  image?: string;
  thumb?: string | null;
  medium?: string | null;
  large?: string | null;
}

/**
 * The copy of a photo that fits the screen: the API makes 480, 960 and 1600 px wide copies, and the
 * original is used when a copy is missing. `width` is the space the photo takes, in points.
 */
export function photoFor(img: ApiPhoto, width: number, ratio: number = PixelRatio.get()): string | null {
  const need = width * ratio;
  const pick = need <= 480 ? img.thumb : need <= 960 ? img.medium : img.large;
  return mediaUrl(pick || img.url || img.image);
}

/** Photos for a card or the detail gallery, sized to the given width. */
export function sizedPhotos(images: ApiPhoto[] | undefined, width: number): string[] {
  return (images ?? []).map((i) => photoFor(i, width)).filter((u): u is string => !!u);
}

/** Photos for the full-screen viewer: the large copy. */
export function fullPhotos(images: ApiPhoto[] | undefined): string[] {
  return (images ?? []).map((i) => mediaUrl(i.large || i.url || i.image)).filter((u): u is string => !!u);
}
