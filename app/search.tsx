import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { cars, market } from "@/api/vrc";
import { Button } from "@/components/Button";
import { DateField } from "@/components/DateField";
import { TextField } from "@/components/TextField";
import { Chip, Segmented } from "@/components/UI";
import { NO_FILTERS, filterQuery, parseFilters, type Filters } from "@/lib/filters";
import { addDays, isoDay } from "@/lib/format";
import { makeStyles, palette, useTokens } from "@/theme/tokens";

const ERAS = [
  { value: "", label: "All" },
  { value: "vintage", label: "Vintage" },
  { value: "classic", label: "Classic" },
  { value: "retro", label: "Retro" },
];
const COUNTRIES = [
  { value: "", label: "USA and Canada" },
  { value: "US", label: "USA" },
  { value: "CA", label: "Canada" },
];

const useStyles = makeStyles((t) => ({
  root: { flex: 1, backgroundColor: palette.bg },
  head: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: t.spacing.md,
    paddingHorizontal: t.gutter,
    paddingBottom: t.px(0.7),
  },
  title: { flex: 1, ...t.typography.h1, color: palette.text },
  close: { width: t.control, height: t.control, alignItems: "center", justifyContent: "center" },
  scroll: { width: "100%", maxWidth: t.px(42), alignSelf: "center", paddingHorizontal: t.gutter, paddingBottom: t.spacing.lg },
  seg: { marginBottom: t.spacing.sm },
  field: { borderBottomWidth: 1, borderBottomColor: palette.border, paddingVertical: t.px(0.95) },
  label: { ...t.typography.smallStrong, color: palette.text },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: t.spacing.sm, marginTop: t.px(0.6) },
  group: { paddingTop: t.px(0.95) },
  link: { ...t.typography.body, color: palette.textMuted, textDecorationLine: "underline", paddingVertical: t.spacing.sm },
  bar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: t.spacing.md,
    borderTopWidth: 1,
    borderTopColor: palette.border,
    paddingHorizontal: t.gutter,
    paddingTop: t.px(0.75),
    backgroundColor: palette.bg,
  },
  clear: { ...t.typography.body, color: palette.text, textDecorationLine: "underline" },
  show: { flexGrow: 1, flexShrink: 1, flexBasis: t.px(10) },
}));

/** Where, dates, highest price and era. Rent or Buy. The button shows how many cars match. */
export default function SearchScreen(): JSX.Element {
  const styles = useStyles();
  const t = useTokens();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ f?: string }>();
  const [f, setF] = useState<Filters>(() => parseFilters(params.f));
  const [count, setCount] = useState<number | null>(null);
  const set = (patch: Partial<Filters>): void => setF((prev) => ({ ...prev, ...patch }));

  useEffect(() => {
    let alive = true;
    setCount(null);
    const timer = setTimeout(() => {
      const run = f.mode === "rent" ? cars.search(filterQuery(f)) : market.search(filterQuery(f));
      run
        .then((r) => {
          if (!alive) return;
          const list = Array.isArray(r) ? r : r.results;
          setCount(Array.isArray(r) ? r.length : (r.count ?? list.length));
        })
        .catch(() => alive && setCount(null));
    }, 300);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [f]);

  function show(): void {
    router.dismissTo({ pathname: "/(tabs)/explore", params: { f: JSON.stringify(f) } });
  }

  const today = isoDay(new Date());
  const rent = f.mode === "rent";
  const label =
    count === null ? "Show cars" : `Show ${count} ${count === 1 ? "car" : "cars"}`;

  return (
    <View style={styles.root}>
      <View style={[styles.head, { paddingTop: insets.top + t.spacing.sm }]}>
        <Text style={styles.title} accessibilityRole="header">
          Find a classic
        </Text>
        <Pressable onPress={() => router.back()} style={styles.close} accessibilityRole="button" accessibilityLabel="Close">
          <Ionicons name="close-outline" size={t.icon} color={palette.text} />
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.seg}>
          <Segmented<"rent" | "buy">
            options={[
              { value: "rent", label: "Rent" },
              { value: "buy", label: "Buy" },
            ]}
            value={f.mode}
            onChange={(mode) => set({ mode })}
          />
        </View>
        <View style={styles.field}>
          <TextField
            label="Where"
            value={f.city}
            onChangeText={(city) => set({ city })}
            placeholder="City, such as Austin or Toronto"
            returnKeyType="search"
          />
        </View>
        {rent ? (
          <View style={[styles.field, { gap: t.spacing.sm }]}>
            <DateField
              label="From"
              value={f.start}
              onChange={(start) => set({ start, end: f.end && f.end > start ? f.end : addDays(start, 1) })}
              minimumDate={new Date()}
            />
            <DateField
              label="Until"
              value={f.end}
              onChange={(end) => set({ end })}
              minimumDate={new Date(`${addDays(f.start || today, 1)}T00:00:00`)}
            />
            {f.start || f.end ? (
              <Pressable onPress={() => set({ start: "", end: "" })} accessibilityRole="button">
                <Text style={styles.link}>Clear dates</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}
        <View style={styles.field}>
          <TextField
            label={`${rent ? "Highest price a day" : "Highest price"} (${f.country === "CA" ? "CA$" : "$"})`}
            value={f.maxPrice}
            onChangeText={(maxPrice) => set({ maxPrice: maxPrice.replace(/[^0-9]/g, "") })}
            keyboardType="number-pad"
            placeholder="Any price"
          />
        </View>
        <View style={styles.group}>
          <Text style={styles.label}>Era</Text>
          <View style={styles.chips}>
            {ERAS.map((e) => (
              <Chip key={e.value || "all"} label={e.label} selected={f.era === e.value} onPress={() => set({ era: e.value })} />
            ))}
          </View>
        </View>
        <View style={styles.group}>
          <Text style={styles.label}>Country</Text>
          <View style={styles.chips}>
            {COUNTRIES.map((c) => (
              <Chip key={c.value || "both"} label={c.label} selected={f.country === c.value} onPress={() => set({ country: c.value })} />
            ))}
          </View>
        </View>
      </ScrollView>
      <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, t.spacing.md) }]}>
        <Pressable onPress={() => setF({ ...NO_FILTERS, mode: f.mode })} accessibilityRole="button">
          <Text style={styles.clear}>Clear</Text>
        </Pressable>
        <View style={styles.show}>
          <Button label={label} onPress={show} />
        </View>
      </View>
    </View>
  );
}
