import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { Button } from "@/components/Button";
import { pickDocument, pickPhoto, type PickedFile } from "@/lib/upload";
import { palette, spacing, typography } from "@/theme/tokens";

interface FileFieldProps {
  label: string;
  file: PickedFile | null;
  onChange: (file: PickedFile | null) => void;
  /** Allow choosing a PDF from Files. */
  allowDocument?: boolean;
  helper?: string;
}

/** Take a photo, choose from the library, or (optionally) pick a PDF. */
export function FileField({ label, file, onChange, allowDocument = true, helper }: FileFieldProps): JSX.Element {
  const [error, setError] = useState<string | null>(null);
  const run = async (fn: () => Promise<PickedFile | null>): Promise<void> => {
    setError(null);
    try {
      const picked = await fn();
      if (picked) onChange(picked);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add the file.");
    }
  };
  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{file ? file.name : "No file chosen"}</Text>
      <View style={styles.row}>
        <View style={styles.flex}>
          <Button label="Camera" variant="secondary" onPress={() => run(() => pickPhoto("camera"))} />
        </View>
        <View style={styles.flex}>
          <Button label="Photos" variant="secondary" onPress={() => run(() => pickPhoto("library"))} />
        </View>
        {allowDocument ? (
          <View style={styles.flex}>
            <Button label="PDF" variant="secondary" onPress={() => run(pickDocument)} />
          </View>
        ) : null}
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : helper ? <Text style={styles.helper}>{helper}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs },
  label: { ...typography.small, color: palette.text, fontWeight: "600" },
  value: { ...typography.body, color: palette.textMuted },
  row: { flexDirection: "row", gap: spacing.sm },
  flex: { flex: 1 },
  error: { ...typography.small, color: palette.danger },
  helper: { ...typography.small, color: palette.textMuted },
});
