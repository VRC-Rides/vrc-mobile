import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { FlatList, Image, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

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
  photo: { backgroundColor: palette.surfaceAlt },
  noPhoto: { alignItems: "center", justifyContent: "center", backgroundColor: palette.surfaceAlt },
  noPhotoText: { ...t.typography.small, color: palette.textMuted },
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
  dots: { position: "absolute", left: 0, right: 0, flexDirection: "row", justifyContent: "center", gap: t.spacing.xs },
  dot: { width: t.px(0.4), height: t.px(0.4), borderRadius: t.px(0.2), backgroundColor: "rgba(255,255,255,0.6)" },
  dotOn: { backgroundColor: "#FFFFFF" },
  main: { flex: 1 },
  scroll: { flexGrow: 1 },
  body: { paddingHorizontal: t.gutter, paddingVertical: t.px(1.1), width: "100%", maxWidth: t.px(42), alignSelf: "center" },
}));

interface Props {
  /** Photo URLs, first one shown first. */
  photos: string[];
  label: string;
  saved: boolean;
  onToggleSave: () => void;
  /** Short plain message when saving failed. */
  saveMessage?: string | null;
  children: ReactNode;
  footer: ReactNode;
}

/**
 * Car page frame: photo to the top edge with square Back and Save buttons, the details below, a fixed
 * bar at the bottom. When the screen is wider than tall (phones and tablets on their side) the photo takes the left half.
 */
export function DetailShell({ photos, label, saved, onToggleSave, saveMessage, children, footer }: Props): JSX.Element {
  const styles = useStyles();
  const t = useTokens();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [page, setPage] = useState(0);
  const listRef = useRef<FlatList<string>>(null);

  // Side by side only when the screen is wider than tall (phones and tablets on their side).
  const split = t.wide && t.width > t.height;
  const ratio = usePhotoRatio(photos[0]);
  const photoW = split ? t.width / 2 : t.width;
  const photoH = split ? t.height : photoW / ratio;
  const top = insets.top + t.px(0.6);

  const gallery = (
    <View style={[styles.photoCol, split ? styles.photoColWide : { height: photoH }]}>
      {photos.length ? (
        <FlatList
          ref={listRef}
          data={photos}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          keyExtractor={(u, i) => `${i}-${u}`}
          onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / photoW))}
          getItemLayout={(_, index) => ({ length: photoW, offset: photoW * index, index })}
          renderItem={({ item, index }) => (
            <Image
              source={{ uri: item }}
              resizeMode="contain"
              style={[styles.photo, { width: photoW, height: photoH }]}
              accessibilityLabel={`${label}, photo ${index + 1} of ${photos.length}`}
            />
          )}
        />
      ) : (
        <View style={[styles.noPhoto, { width: photoW, height: photoH }]}>
          <Text style={styles.noPhotoText}>No photos yet</Text>
        </View>
      )}
      {photos.length > 1 ? (
        <View style={[styles.dots, { bottom: t.spacing.sm }]} pointerEvents="none">
          {photos.map((_, i) => (
            <View key={i} style={[styles.dot, i === page ? styles.dotOn : null]} />
          ))}
        </View>
      ) : null}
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
      {gallery}
      {content}
      {split ? (
        <View style={[styles.over, { top, left: t.width / 2 }]} pointerEvents="box-none">
          <View />
          <SaveButton saved={saved} onPress={onToggleSave} />
        </View>
      ) : null}
    </View>
  );
}

function SaveButton({ saved, onPress }: { saved: boolean; onPress: () => void }): JSX.Element {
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
