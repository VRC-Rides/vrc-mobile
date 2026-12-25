import { useState } from "react";
import { Alert, Image, Pressable, StyleSheet, Text, View } from "react-native";

import { errorMessage, mediaUrl } from "@/api/vrc";
import { Button } from "@/components/Button";
import { ErrorText, ui } from "@/components/UI";
import { appendFile, pickPhoto } from "@/lib/upload";
import { palette, radius, spacing, typography } from "@/theme/tokens";

interface Photo {
  id: number;
  url?: string;
  image?: string;
}

interface Props {
  photos: Photo[];
  upload: (fd: FormData) => Promise<unknown>;
  remove: (id: number) => Promise<unknown>;
  onChange: () => void | Promise<void>;
  max?: number;
}

/** Add (camera or library) and remove photos. The API resizes them and strips location data. */
export function PhotoManager({ photos, upload, remove, onChange, max = 12 }: Props): JSX.Element {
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
        {photos.map((p) => {
          const uri = mediaUrl(p.url ?? p.image);
          return (
            <Pressable
              key={p.id}
              accessibilityRole="button"
              accessibilityLabel="Remove photo"
              onPress={() => confirmRemove(p)}
              style={styles.thumbWrap}
            >
              {uri ? <Image source={{ uri }} style={styles.thumb} /> : <View style={styles.thumb} />}
              <Text style={styles.remove}>Remove</Text>
            </Pressable>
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

const styles = StyleSheet.create({
  wrap: { gap: spacing.md },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  thumbWrap: { width: "31%", gap: 2 },
  thumb: { width: "100%", aspectRatio: 1, borderRadius: radius.md, backgroundColor: palette.border },
  remove: { ...typography.small, color: palette.danger, textAlign: "center" },
  row: { flexDirection: "row", gap: spacing.sm },
  flex: { flex: 1 },
});
