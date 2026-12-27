import { Text, View } from "react-native";

import type { Booking } from "@/api/vrc";
import { Notice } from "@/components/UI";
import { endedText, tripStages } from "@/lib/tripStages";
import { fonts, makeStyles, palette } from "@/theme/tokens";

const useStyles = makeStyles((t) => ({
  wrap: { flexDirection: "row", flexWrap: "wrap", columnGap: t.spacing.md, rowGap: t.spacing.xs },
  step: { ...t.typography.small, color: palette.textMuted },
  done: { color: palette.text },
  current: { color: palette.text, fontFamily: fonts.semibold, textDecorationLine: "underline" },
}));

/** The steps from request to return, with the current one marked in words as well as style. Canceled trips say so plainly. */
export function TripStages({ b }: { b: Booking }): React.JSX.Element | null {
  const styles = useStyles();
  const steps = tripStages(b);
  if (!steps.length) {
    const text = endedText(b);
    return text ? <Notice tone="danger">{text}</Notice> : null;
  }
  const at = steps.find((s) => s.state === "current")?.label ?? steps[steps.length - 1]?.label;
  return (
    <View style={styles.wrap} accessible accessibilityLabel={`Trip steps. Now: ${at}.`}>
      {steps.map((s) => (
        <Text key={s.label} style={[styles.step, s.state === "done" ? styles.done : null, s.state === "current" ? styles.current : null]}>
          {s.state === "done" ? `${s.label} (done)` : s.label}
        </Text>
      ))}
    </View>
  );
}
