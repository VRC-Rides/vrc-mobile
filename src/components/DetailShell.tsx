import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useEffect, useState, type ReactNode } from "react";
import { Image, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { CarPhotos } from "@/components/CarPhotos";
import { LightStatusBar } from "@/components/LightStatusBar";
import { PhotoViewer } from "@/components/PhotoViewer";
import { ErrorText } from "@/components/UI";
import { makeStyles, palette, useTokens } from "@/theme/tokens";

/** Shape of the first photo, kept between 5:4 and 9:5, so the hero fits the car and the whole car shows. */
function usePhotoRatio(uri: string | undefined): number {
  const [ratio, setRatio] = useState(1.5);
  useEffect(() => {
    if (!uri) return;
    Image.getSize(
      uri,
      (w, h) => h > 0 && setRatio(Math.min(1.8, Math.max(1.25, w / h))),
      () => undefined,
    );
  }, [uri]);
  return ratio;
}

const useStyles = makeStyles((t) => ({
  root: { flex: 1, backgroundColor: palette.bg },
  rootWide: { flexDirection: "row" },
  photoCol: { backgroundColor: palette.surfaceAlt, justifyContent: "center" },
  photoColWide: { flex: 1 },
  over: {
    position: "absolute",
    left: 0,
    right: 0,
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: t.spacing.md,
  },
  square: {
    width: t.square,
    height: t.square,
    backgroundColor: palette.surface,
    borderRadius: t.radius.md,
    alignItems: "center",
    justifyContent: "center",
  },
  main: { flex: 1 },
  scroll: { flexGrow: 1 },
  body: { paddingHorizontal: t.gutter, paddingVertical: t.px(1.1), width: "100%", maxWidth: t.px(42), alignSelf: "center" },
}));

interface Props {
  /** Photo URLs, first one shown first. */
  photos: string[];
  /** Larger copies for the full-screen viewer; the gallery's own photos when left out. */
  full?: string[];
  label: string;
  saved: boolean;
  onToggleSave: () => void;
  /** Short plain message when saving failed. */
  saveMessage?: string | null;
  /** Price shown over the full-screen photos. */
  priceText?: string;
  children: ReactNode;
  footer: ReactNode;
}

/**
 * Car page frame: photo to the top edge with square Back and Save buttons, the details below, a fixed
 * bar at the bottom. When the screen is wider than tall (phones and tablets on their side) the photo takes the left half.
 */
export function DetailShell({ photos, full, label, saved, onToggleSave, saveMessage, priceText, children, footer }: Props): React.JSX.Element {
  const styles = useStyles();
  const t = useTokens();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [viewer, setViewer] = useState<number | null>(null);

  // Side by side only when the screen is wider than tall (phones and tablets on their side).
  const split = t.wide && t.width > t.height;
  const ratio = usePhotoRatio(photos[0]);
  const photoW = split ? t.width / 2 : t.width;
  const photoH = split ? t.height : photoW / ratio;
  const top = insets.top + t.px(0.6);

  const gallery = (
    <View style={[styles.photoCol, split ? styles.photoColWide : { height: photoH }]}>
      <CarPhotos photos={photos} label={label} width={photoW} height={photoH} onOpen={(i) => setViewer(i)} />
      <View style={[styles.over, { top }]} pointerEvents="box-none">
        <Pressable onPress={() => router.back()} style={styles.square} accessibilityRole="button" accessibilityLabel="Back">
          <Ionicons name="chevron-back-outline" size={t.icon} color={palette.text} />
        </Pressable>
        {split ? null : <SaveButton saved={saved} onPress={onToggleSave} />}
      </View>
    </View>
  );

  const content = (
    <View style={styles.main}>
      <ScrollView contentContainerStyle={styles.scroll} style={styles.main}>
        {split ? (
          <View style={{ height: top + t.square }} />
        ) : null}
        <View style={styles.body}>
          <ErrorText message={saveMessage} />
          {children}
        </View>
      </ScrollView>
      {footer}
    </View>
  );

  return (
    <View style={[styles.root, split ? styles.rootWide : null]}>
      <LightStatusBar />
      {gallery}
      {content}
      <PhotoViewer
        visible={viewer !== null}
        photos={full ?? photos}
        start={viewer ?? 0}
        title={label}
        price={priceText}
        onClose={() => setViewer(null)}
      />
      {split ? (
        <View style={[styles.over, { top, left: t.width / 2 }]} pointerEvents="box-none">
          <View />
          <SaveButton saved={saved} onPress={onToggleSave} />
        </View>
      ) : null}
    </View>
  );
}

function SaveButton({ saved, onPress }: { saved: boolean; onPress: () => void }): React.JSX.Element {
  const styles = useStyles();
  const t = useTokens();
  return (
    <Pressable
      onPress={onPress}
      style={styles.square}
      accessibilityRole="button"
      accessibilityLabel={saved ? "Remove from saved" : "Save"}
      accessibilityState={{ selected: saved }}
    >
      <Ionicons name={saved ? "heart" : "heart-outline"} size={t.icon} color={saved ? palette.primary : palette.text} />
    </Pressable>
  );
}

/** Grey blocks in the shape of the car page (photo, name, price, facts), shown while it loads. */
export function DetailSkeleton(): React.JSX.Element {
  const t = useTokens();
  const insets = useSafeAreaInsets();
  const block = { backgroundColor: palette.surfaceAlt, borderRadius: t.radius.sm } as const;
  return (
    <View style={{ flex: 1, backgroundColor: palette.bg }} accessibilityLabel="Loading the car">
      <View style={[block, { height: t.width / 1.5 + insets.top, borderRadius: 0 }]} />
      <View style={{ padding: t.gutter, gap: t.spacing.md }}>
        <View style={[block, { height: t.px(1.6), width: "70%" }]} />
        <View style={[block, { height: t.px(1), width: "40%" }]} />
        <View style={[block, { height: t.px(4), marginTop: t.spacing.md }]} />
        <View style={[block, { height: t.px(6) }]} />
      </View>
    </View>
  );
}
