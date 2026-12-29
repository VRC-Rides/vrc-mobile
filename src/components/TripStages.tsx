import { Text, useWindowDimensions, View } from "react-native";

import type { Booking } from "@/api/vrc";
import { Notice } from "@/components/UI";
import { outcomeText } from "@/lib/bookingWords";
import { nextNotNow, tripStages } from "@/lib/tripStages";
import { fonts, makeStyles, palette } from "@/theme/tokens";

const useStyles = makeStyles((t) => ({
  wrap: { flexDirection: "row", flexWrap: "wrap", rowGap: t.spacing.xs },
  // Four to a row, so seven steps make 4 + 3 in even columns instead of one word alone on a line.
  step: { ...t.typography.small, color: palette.textMuted, width: "25%", paddingRight: t.spacing.sm },
  stepBig: { width: "100%" },
  done: { color: palette.text },
  current: { color: palette.text, fontFamily: fonts.semibold, textDecorationLine: "underline" },
}));

/** The steps from request to return, with the current one marked in words as well as style. Canceled trips say so plainly. */
export function TripStages({ b }: { b: Booking }): React.JSX.Element | null {
  const styles = useStyles();
  // At large text four columns cannot hold a word like "Confirmed", so each step gets its own line.
  const big = useWindowDimensions().fontScale > 1.4;
  const steps = tripStages(b);
  if (!steps.length) {
    const text = outcomeText(b);
    return text ? <Notice tone="danger">{text}</Notice> : null;
  }
  // Five steps fit one row; seven make 4 + 3 in even columns, never one word alone on a line.
  const cols = steps.length <= 5 ? steps.length : 4;
  const at = steps.find((s) => s.state === "current")?.label ?? steps[steps.length - 1]?.label;
  return (
    <View style={styles.wrap} accessible accessibilityLabel={`Trip steps. ${nextNotNow(b) ? "Next" : "Now"}: ${at}.`}>
      {steps.map((s) => (
        <Text key={s.label} style={[styles.step, { width: `${100 / cols}%` }, big ? styles.stepBig : null, s.state === "done" ? styles.done : null, s.state === "current" ? styles.current : null]}>
          {s.state === "done" ? `${s.label} (done)` : s.label}
        </Text>
      ))}
    </View>
  );
}
