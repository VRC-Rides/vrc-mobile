import { useState } from "react";
import { Alert, Image, Pressable, Text, View } from "react-native";

import { errorMessage, mediaUrl } from "@/api/vrc";
import { Button } from "@/components/Button";
import { ErrorText, useUi } from "@/components/UI";
import { appendFile, pickPhoto } from "@/lib/upload";
import { makeStyles, palette } from "@/theme/tokens";

interface Photo {
  id: number;
  url?: string;
  image?: string;
}

interface Props {
  photos: Photo[];
  upload: (fd: FormData) => Promise<unknown>;
  remove: (id: number) => Promise<unknown>;
  /** Saves a new order (ids, cover first). Without it the move buttons are hidden. */
  reorder?: (order: number[]) => Promise<unknown>;
  onChange: () => void | Promise<void>;
  max?: number;
}

/** Add (camera or library) and remove photos. The API resizes them and strips location data. */
export function PhotoManager({ photos, upload, remove, reorder, onChange, max = 12 }: Props): React.JSX.Element {
  const ui = useUi();
  const styles = useStyles();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function add(source: "camera" | "library"): Promise<void> {
    setError(null);
    setBusy(true);
    try {
      const file = await pickPhoto(source);
      if (file) {
        const fd = new FormData();
        appendFile(fd, "image", file);
        await upload(fd);
        await onChange();
      }
    } catch (err) {
      setError(errorMessage(err, err instanceof Error ? err.message : undefined));
    } finally {
      setBusy(false);
    }
  }

  async function move(index: number, by: -1 | 1): Promise<void> {
    if (!reorder) return;
    const order = photos.map((p) => p.id);
    const to = index + by;
    const a = order[index];
    const b = order[to];
    if (a === undefined || b === undefined) return;
    order[index] = b;
    order[to] = a;
    setError(null);
    setBusy(true);
    try {
      await reorder(order);
      await onChange();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  function confirmRemove(p: Photo): void {
    Alert.alert("Remove this photo?", undefined, [
      { text: "Keep", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: async () => {
          setBusy(true);
          try {
            await remove(p.id);
            await onChange();
          } catch (err) {
            setError(errorMessage(err));
          } finally {
            setBusy(false);
          }
        },
      },
    ]);
  }

  return (
    <View style={styles.wrap}>
      <Text style={ui.muted}>
        The first photo is the cover. Photos are resized and location data is removed before they are shown.
      </Text>
      <View style={styles.grid}>
        {photos.map((p, i) => {
          const uri = mediaUrl(p.url ?? p.image);
          return (
            <View key={p.id} style={styles.thumbWrap}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Remove photo ${i + 1}`}
                onPress={() => confirmRemove(p)}
                style={styles.thumbPress}
              >
                {uri ? <Image source={{ uri }} style={styles.thumb} /> : <View style={styles.thumb} />}
                <Text style={styles.remove}>Remove</Text>
              </Pressable>
              {i === 0 ? <Text style={styles.cover}>Cover photo</Text> : null}
              {reorder && photos.length > 1 ? (
                <View style={styles.moves}>
                  {i > 0 ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Move photo ${i + 1} earlier`}
                      disabled={busy}
                      onPress={() => void move(i, -1)}
                      style={styles.move}
                    >
                      <Text style={styles.moveText}>Earlier</Text>
                    </Pressable>
                  ) : null}
                  {i < photos.length - 1 ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Move photo ${i + 1} later`}
                      disabled={busy}
                      onPress={() => void move(i, 1)}
                      style={styles.move}
                    >
                      <Text style={styles.moveText}>Later</Text>
                    </Pressable>
                  ) : null}
                </View>
              ) : null}
            </View>
          );
        })}
      </View>
      {photos.length === 0 ? <Text style={ui.muted}>No photos yet. Add at least one to list.</Text> : null}
      {photos.length < max ? (
        <View style={styles.row}>
          <View style={styles.flex}>
            <Button label="Take photo" variant="secondary" loading={busy} onPress={() => add("camera")} />
          </View>
          <View style={styles.flex}>
            <Button label="Add from photos" variant="secondary" loading={busy} onPress={() => add("library")} />
          </View>
        </View>
      ) : null}
      <ErrorText message={error} />
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  wrap: { gap: t.spacing.md },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: t.spacing.sm },
  thumbWrap: { width: "31%", gap: t.px(0.12) },
  thumbPress: { width: "100%", gap: t.px(0.12) },
  cover: { ...t.typography.small, color: palette.textMuted, textAlign: "center" },
  moves: { flexDirection: "row", justifyContent: "center", gap: t.spacing.sm },
  move: { minHeight: t.control, justifyContent: "center", paddingHorizontal: t.spacing.xs },
  moveText: { ...t.typography.small, color: palette.text, textDecorationLine: "underline" },
  thumb: { width: "100%", aspectRatio: 1, borderRadius: t.radius.md, backgroundColor: palette.border },
  remove: { ...t.typography.small, color: palette.danger, textAlign: "center" },
  row: { flexDirection: "row", gap: t.spacing.sm },
  flex: { flex: 1 },
}));
