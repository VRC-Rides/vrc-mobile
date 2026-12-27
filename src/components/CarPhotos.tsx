import { Ionicons } from "@expo/vector-icons";
import { useEffect, useRef, useState } from "react";
import { FlatList, Image, Pressable, Text, View, type LayoutChangeEvent } from "react-native";

import { makeStyles, palette, tapSlop, useTokens } from "@/theme/tokens";

interface Props {
  photos: string[];
  label: string;
  /** Opens the full-screen viewer at this photo. */
  onOpen?: (index: number) => void;
  /** Fixed height. Default: the width at 3 to 2. */
  height?: number;
  /** Fixed width. Default: the width the parent gives. */
  width?: number;
  /** The photo the parent wants shown (the viewer closing on another photo). */
  index?: number;
}

/**
 * A row of photos you swipe or step through with the arrows. The arrows and the "2 / 4" count are always shown
 * (this is a touch screen). The first photo loads at once; the next one loads when it is the next to be shown.
 * The photo fills its 3 to 2 frame (cover), centered, so a 4 to 3 photo loses only a little at the top and bottom.
 * The full-screen viewer shows the whole photo.
 */
export function CarPhotos({ photos, label, onOpen, height, width: fixedWidth, index }: Props): React.JSX.Element {
  const styles = useStyles();
  const t = useTokens();
  const [measured, setMeasured] = useState(0);
  const width = fixedWidth ?? (measured || Math.max(1, t.width - 2 * t.gutter));
  const h = height ?? width / 1.5;
  const [page, setPage] = useState(index ?? 0);
  const ref = useRef<FlatList<string>>(null);
  const count = photos.length;

  useEffect(() => {
    if (index != null && index !== page && index < count) go(index, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index]);

  function go(next: number, animated = true): void {
    if (next < 0 || next >= count) return;
    setPage(next);
    ref.current?.scrollToOffset({ offset: next * width, animated });
  }

  function onLayout(e: LayoutChangeEvent): void {
    if (fixedWidth == null) setMeasured(e.nativeEvent.layout.width);
  }

  if (!count) {
    return (
      <View style={[styles.box, styles.none, { height: h }]} accessibilityLabel={`${label}, no photo yet`}>
        <Text style={styles.noneText}>No photo yet</Text>
      </View>
    );
  }

  return (
    <View style={[styles.box, { height: h, width: fixedWidth }]} onLayout={onLayout}>
      <FlatList
        ref={ref}
        data={photos}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        keyExtractor={(u, i) => `${i}-${u}`}
        getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
        onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / width))}
        extraData={`${page}-${width}`}
        initialNumToRender={count}
        windowSize={3}
        renderItem={({ item, index: i }) => (
          <Pressable
            onPress={() => onOpen?.(i)}
            disabled={!onOpen}
            accessibilityRole="button"
            accessibilityLabel={`${label}, photo ${i + 1} of ${count}. Open the photos`}
            style={{ width, height: h }}
          >
            {Math.abs(i - page) <= 1 ? (
              <Image source={{ uri: item }} resizeMode="cover" style={{ width, height: h }} />
            ) : null}
          </Pressable>
        )}
      />
      {count > 1 ? (
        <>
          {page > 0 ? (
            <Pressable
              onPress={() => go(page - 1)}
              style={[styles.arrow, styles.left]}
              accessibilityRole="button"
              accessibilityLabel="Previous photo"
              hitSlop={tapSlop(t.px(2.2))}
            >
              <Ionicons name="chevron-back-outline" size={t.iconSmall} color={palette.text} />
            </Pressable>
          ) : null}
          {page < count - 1 ? (
            <Pressable
              onPress={() => go(page + 1)}
              style={[styles.arrow, styles.right]}
              accessibilityRole="button"
              accessibilityLabel="Next photo"
              hitSlop={tapSlop(t.px(2.2))}
            >
              <Ionicons name="chevron-forward-outline" size={t.iconSmall} color={palette.text} />
            </Pressable>
          ) : null}
          <View style={styles.count} pointerEvents="none">
            <Text style={styles.countText} accessibilityLabel={`Photo ${page + 1} of ${count}`}>
              {page + 1} / {count}
            </Text>
          </View>
        </>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  box: { backgroundColor: palette.surfaceAlt, borderRadius: t.radius.sm, overflow: "hidden", width: "100%" },
  none: { alignItems: "center", justifyContent: "center" },
  noneText: { ...t.typography.small, color: palette.textMuted },
  arrow: {
    position: "absolute",
    top: "50%",
    marginTop: -t.px(1.1),
    width: t.px(2.2),
    height: t.px(2.2),
    borderRadius: t.px(1.1),
    backgroundColor: palette.surface,
    borderWidth: 1,
    borderColor: palette.border,
    alignItems: "center",
    justifyContent: "center",
  },
  left: { left: t.spacing.sm },
  right: { right: t.spacing.sm },
  count: {
    position: "absolute",
    left: t.spacing.sm,
    bottom: t.spacing.sm,
    backgroundColor: palette.surface,
    borderRadius: t.radius.sm,
    paddingHorizontal: t.spacing.sm,
    paddingVertical: t.px(0.1),
  },
  countText: { ...t.typography.caption, color: palette.text },
}));
