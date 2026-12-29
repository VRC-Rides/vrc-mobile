import { useState } from "react";
import { Text, View } from "react-native";

import { Button } from "@/components/Button";
import { ErrorText, useUi } from "@/components/UI";
import { pickPhoto, type PickedFile } from "@/lib/upload";
import { makeStyles } from "@/theme/tokens";

const MAX = 20;

const useStyles = makeStyles((t) => ({
  group: { gap: t.spacing.sm },
  row: { flexDirection: "row", flexWrap: "wrap", gap: t.spacing.sm },
  flex: { flexGrow: 1, flexBasis: t.px(9) },
  item: { flexDirection: "row", alignItems: "center", gap: t.spacing.sm },
  name: { flex: 1 },
}));

/** A set of photos taken with the camera or chosen from the library, with a short hint and a count. */
export function PhotoSet({
  label,
  hint,
  files,
  onChange,
  error,
}: {
  label: string;
  hint?: string;
  files: PickedFile[];
  onChange: (files: PickedFile[]) => void;
  error?: string | null;
}): React.JSX.Element {
  const ui = useUi();
  const styles = useStyles();
  const [problem, setProblem] = useState<string | null>(null);

  async function add(source: "camera" | "library"): Promise<void> {
    setProblem(null);
    if (files.length >= MAX) {
      setProblem(`Up to ${MAX} photos.`);
      return;
    }
    try {
      const p = await pickPhoto(source);
      if (p) onChange([...files, p]);
    } catch (err) {
      setProblem(err instanceof Error ? err.message : "Could not add the photo.");
    }
  }

  return (
    <View style={styles.group}>
      <Text style={ui.h3}>{label}</Text>
      {hint ? <Text style={ui.muted}>{hint}</Text> : null}
      {files.map((p, i) => (
        <View key={`${p.uri}-${i}`} style={styles.item}>
          <Text style={[ui.body, styles.name]}>
            {p.name}
          </Text>
          <Button
            label="Remove"
            variant="ghost"
            accessibilityLabel={`Remove ${p.name}`}
            onPress={() => onChange(files.filter((_, j) => j !== i))}
          />
        </View>
      ))}
      <Text style={ui.muted}>{files.length === 1 ? "1 photo added." : `${files.length} photos added.`}</Text>
      <View style={styles.row}>
        <View style={styles.flex}>
          <Button label="Camera" variant="secondary" accessibilityLabel={`${label}: camera`} onPress={() => add("camera")} />
        </View>
        <View style={styles.flex}>
          <Button label="Library" variant="secondary" accessibilityLabel={`${label}: library`} onPress={() => add("library")} />
        </View>
      </View>
      <ErrorText message={problem ?? error} />
    </View>
  );
}
