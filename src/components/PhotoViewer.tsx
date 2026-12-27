import { Ionicons } from "@expo/vector-icons";
import { StatusBar } from "expo-status-bar";
import { useEffect, useRef, useState } from "react";
import { FlatList, Image, Modal, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/Button";
import { makeStyles, palette, useTokens } from "@/theme/tokens";

interface Props {
  visible: boolean;
  photos: string[];
  /** The photo to open on. */
  start?: number;
  title: string;
  price?: string;
  /** Shows the "View car" button. Left out on the car's own page. */
  onViewCar?: () => void;
  onClose: () => void;
}

/** Full-screen photos over whatever is behind (the list stays mounted, so closing returns to the same place). */
export function PhotoViewer({ visible, photos, start = 0, title, price, onViewCar, onClose }: Props): React.JSX.Element {
  const styles = useStyles();
  const t = useTokens();
  const insets = useSafeAreaInsets();
  const [page, setPage] = useState(start);
  const big = useRef<FlatList<string>>(null);
  const strip = useRef<FlatList<string>>(null);
  const count = photos.length;
  const thumb = t.px(4.5);
  const stageH = Math.max(t.px(10), t.height - insets.top - insets.bottom - t.px(18));

  useEffect(() => {
    if (visible) setPage(start);
  }, [visible, start]);

  function go(next: number, animated = true): void {
    if (next < 0 || next >= count) return;
    setPage(next);
    big.current?.scrollToOffset({ offset: next * t.width, animated });
    strip.current?.scrollToIndex({ index: next, animated, viewPosition: 0.5 });
  }

  return (
    <Modal visible={visible} animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={[styles.root, { paddingTop: insets.top, paddingBottom: Math.max(insets.bottom, t.spacing.md) }]}>
        <StatusBar style="light" />
        <View style={styles.head}>
          <View style={styles.headText}>
            <Text style={styles.title}>
              {title}
            </Text>
            {price ? <Text style={styles.price}>{price}</Text> : null}
          </View>
          <Pressable onPress={onClose} style={styles.close} accessibilityRole="button" accessibilityLabel="Close photos">
            <Ionicons name="close-outline" size={t.icon} color={palette.panelText} />
          </Pressable>
        </View>
        <View style={{ height: stageH }}>
          <FlatList
            ref={big}
            data={photos}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            keyExtractor={(u, i) => `${i}-${u}`}
            initialScrollIndex={Math.min(start, Math.max(0, count - 1))}
            getItemLayout={(_, i) => ({ length: t.width, offset: t.width * i, index: i })}
            onMomentumScrollEnd={(e) => {
              const next = Math.round(e.nativeEvent.contentOffset.x / t.width);
              setPage(next);
              strip.current?.scrollToIndex({ index: next, animated: true, viewPosition: 0.5 });
            }}
            windowSize={3}
            renderItem={({ item, index }) => (
              <View style={{ width: t.width, height: stageH }}>
                {Math.abs(index - page) <= 1 ? (
                  <Image
                    source={{ uri: item }}
                    resizeMode="contain"
                    style={{ width: t.width, height: stageH }}
                    accessibilityLabel={`${title}, photo ${index + 1} of ${count}`}
                  />
                ) : null}
              </View>
            )}
          />
          {page > 0 ? (
            <Pressable
              onPress={() => go(page - 1)}
              style={[styles.arrow, { left: t.spacing.sm }]}
              accessibilityRole="button"
              accessibilityLabel="Previous photo"
            >
              <Ionicons name="chevron-back-outline" size={t.icon} color={palette.text} />
            </Pressable>
          ) : null}
          {page < count - 1 ? (
            <Pressable
              onPress={() => go(page + 1)}
              style={[styles.arrow, { right: t.spacing.sm }]}
              accessibilityRole="button"
              accessibilityLabel="Next photo"
            >
              <Ionicons name="chevron-forward-outline" size={t.icon} color={palette.text} />
            </Pressable>
          ) : null}
        </View>
        <Text style={styles.count}>
          {page + 1} / {count}
        </Text>
        <FlatList
          ref={strip}
          data={photos}
          horizontal
          showsHorizontalScrollIndicator={false}
          keyExtractor={(u, i) => `t${i}-${u}`}
          style={styles.strip}
          contentContainerStyle={styles.stripContent}
          getItemLayout={(_, i) => ({ length: thumb * 1.4 + t.spacing.sm, offset: (thumb * 1.4 + t.spacing.sm) * i, index: i })}
          renderItem={({ item, index }) => (
            <Pressable
              onPress={() => go(index)}
              accessibilityRole="button"
              accessibilityLabel={`Show photo ${index + 1}`}
              accessibilityState={{ selected: index === page }}
              style={[styles.thumb, { width: thumb * 1.4, height: thumb }, index === page ? styles.thumbOn : null]}
            >
              <Image source={{ uri: item }} resizeMode="cover" style={{ width: "100%", height: "100%" }} />
            </Pressable>
          )}
        />
        {onViewCar ? (
          <View style={styles.foot}>
            <Button label="View car" onPress={onViewCar} />
          </View>
        ) : null}
      </View>
    </Modal>
  );
}

const useStyles = makeStyles((t) => ({
  root: { flex: 1, backgroundColor: palette.footerBg },
  head: { flexDirection: "row", alignItems: "center", paddingHorizontal: t.gutter, gap: t.spacing.md, minHeight: t.control },
  headText: { flex: 1 },
  title: { ...t.typography.bodyStrong, color: palette.panelText },
  price: { ...t.typography.small, color: palette.panelMuted },
  close: { width: t.control, height: t.control, alignItems: "center", justifyContent: "center" },
  arrow: {
    position: "absolute",
    top: "50%",
    marginTop: -t.px(1.4),
    width: t.px(2.8),
    height: t.px(2.8),
    borderRadius: t.px(1.4),
    backgroundColor: palette.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  count: { ...t.typography.caption, color: palette.panelText, textAlign: "center", paddingVertical: t.spacing.xs },
  strip: { flexGrow: 0 },
  stripContent: { paddingHorizontal: t.gutter, gap: t.spacing.sm },
  thumb: { borderWidth: 2, borderColor: "transparent", borderRadius: t.radius.sm, overflow: "hidden" },
  thumbOn: { borderColor: palette.panelText },
  foot: { paddingHorizontal: t.gutter, paddingTop: t.spacing.md },
}));
