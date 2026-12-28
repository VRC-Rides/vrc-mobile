import { useState } from "react";
import { Text, View } from "react-native";

import { Button } from "@/components/Button";
import { QA_NO_REAL_DOCUMENTS, TestSiteNote } from "@/components/TestSiteNote";
import { pickDocument, pickPhoto, type PickedFile } from "@/lib/upload";
import { makeStyles, palette } from "@/theme/tokens";

interface FileFieldProps {
  label: string;
  file: PickedFile | null;
  onChange: (file: PickedFile | null) => void;
  /** Allow choosing a PDF from Files. */
  allowDocument?: boolean;
  helper?: string;
  /** ID, license, ownership or insurance papers: the QA build asks for no real ones. */
  personalDocument?: boolean;
}

/** Take a photo, choose from the library, or (optionally) pick a PDF. */
export function FileField({ label, file, onChange, allowDocument = true, helper, personalDocument }: FileFieldProps): React.JSX.Element {
  const styles = useStyles();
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
      {personalDocument ? <TestSiteNote>{QA_NO_REAL_DOCUMENTS}</TestSiteNote> : null}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  wrap: { gap: t.spacing.xs },
  label: { ...t.typography.smallStrong, color: palette.text },
  value: { ...t.typography.body, color: palette.textMuted },
  row: { flexDirection: "row", gap: t.spacing.sm },
  flex: { flex: 1 },
  error: { ...t.typography.small, color: palette.danger },
  helper: { ...t.typography.small, color: palette.textMuted },
}));
