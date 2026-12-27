import { Text, View } from "react-native";

import type { PlaceChoice } from "@/api/vrc";
import { Button } from "@/components/Button";
import { makeStyles, palette } from "@/theme/tokens";

/** Several towns share the typed name: a short line of buttons that switch the search to the one meant. */
export function DidYouMean({ choices, onPick }: { choices: PlaceChoice[]; onPick: (near: string) => void }): React.JSX.Element {
  const styles = useStyles();
  return (
    <View style={styles.row} accessibilityLabel="Did you mean">
      <Text style={styles.text}>Did you mean</Text>
      {choices.map((c, i) => (
        <View key={c.near} style={styles.choice}>
          <Button variant="secondary" label={c.label} onPress={() => onPick(c.near)} style={styles.button} />
          <Text style={styles.text}>{i < choices.length - 1 ? "or" : "?"}</Text>
        </View>
      ))}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  row: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: t.spacing.sm, paddingHorizontal: t.gutter, paddingBottom: t.spacing.md },
  choice: { flexDirection: "row", alignItems: "center", gap: t.spacing.sm },
  button: { minHeight: t.control, paddingVertical: 0 },
  text: { ...t.typography.body, color: palette.textMuted },
}));
