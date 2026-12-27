import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";

import { placesApi, type PlaceSuggestion } from "@/api/vrc";
import { makeStyles, palette } from "@/theme/tokens";

export interface Town {
  city: string;
  state: string;
  postal?: string;
}

/** "Meridian, ID" or "83642, Meridian, ID" to a town; anything else (a whole state, say) is not a town. */
export function townFromSuggestion(s: PlaceSuggestion): Town | null {
  if (s.kind === "state") return null;
  const parts = s.label.split(",").map((p) => p.trim());
  const state = parts[parts.length - 1] ?? "";
  if (parts.length < 2 || !/^[A-Za-z]{2}$/.test(state)) return null;
  if (s.kind === "postal") return parts.length >= 3 ? { city: parts.slice(1, -1).join(", "), state: state.toUpperCase(), postal: parts[0] } : null;
  return { city: parts.slice(0, -1).join(", "), state: state.toUpperCase() };
}

/**
 * Real towns that match what was typed (a name or a ZIP or postal code), so a small town is
 * chosen rather than typed with the state by hand. Pick one and it fills the city and state.
 */
export function TownSuggest({
  query,
  country,
  onPick,
}: {
  query: string;
  country: "US" | "CA";
  onPick: (t: Town) => void;
}): React.JSX.Element | null {
  const styles = useStyles();
  const [towns, setTowns] = useState<(Town & { label: string })[]>([]);
  const [failed, setFailed] = useState(false);
  const typed = query.trim();

  useEffect(() => {
    if (typed.length < 2) {
      setTowns([]);
      setFailed(false);
      return undefined;
    }
    let live = true;
    const timer = setTimeout(() => {
      placesApi
        .suggest(typed, "rent")
        .then((found) => {
          if (!live) return;
          setFailed(false);
          const seen = new Set<string>();
          const list: (Town & { label: string })[] = [];
          for (const s of found) {
            const t = s.country === country ? townFromSuggestion(s) : null;
            if (!t || seen.has(s.label)) continue;
            seen.add(s.label);
            list.push({ ...t, label: s.label });
          }
          setTowns(list.slice(0, 5));
        })
        .catch(() => {
          if (!live) return;
          setTowns([]);
          setFailed(true);
        });
    }, 250);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [typed, country]);

  if (failed && typed.length >= 2) {
    return <Text style={styles.note}>Could not look up towns. Type the city and state yourself.</Text>;
  }
  if (!towns.length) return null;
  return (
    <View style={styles.list} accessibilityLabel="Matching towns">
      {towns.map((t) => (
        <Pressable
          key={t.label}
          accessibilityRole="button"
          accessibilityLabel={t.label}
          onPress={() => {
            setTowns([]);
            onPick(t);
          }}
          style={styles.row}
        >
          <Text style={styles.text}>{t.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  list: { borderWidth: 1, borderColor: palette.border, borderRadius: t.radius.md, backgroundColor: palette.surface },
  row: { minHeight: t.controlTall, justifyContent: "center", paddingHorizontal: t.spacing.md, borderBottomWidth: 1, borderBottomColor: palette.border },
  text: { ...t.typography.body, color: palette.text },
  note: { ...t.typography.small, color: palette.textMuted },
}));
