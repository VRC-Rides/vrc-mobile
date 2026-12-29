import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { placesApi, searchApi, type SearchSummary } from "@/api/vrc";
import { Button } from "@/components/Button";
import { DateRangeFields } from "@/components/DateRangeFields";
import { PickerSheet } from "@/components/SearchSheets";
import { NO_FILTERS, parseFilters, type Filters } from "@/lib/filters";
import { addDays } from "@/lib/format";
import { locateMe } from "@/lib/locate";
import { saveMyPosition } from "@/lib/myPlace";
import { makeStyles, palette, useTokens } from "@/theme/tokens";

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
  tabs: { flexDirection: "row", gap: t.px(0.2), alignItems: "flex-end" },
  tab: {
    minHeight: t.control,
    paddingHorizontal: t.spacing.lg,
    justifyContent: "center",
    borderWidth: 1,
    borderColor: palette.border,
    borderTopLeftRadius: t.radius.md,
    borderTopRightRadius: t.radius.md,
    backgroundColor: palette.surfaceAlt,
  },
  tabOn: { backgroundColor: palette.surface, borderColor: palette.borderStrong, borderBottomColor: palette.surface, marginBottom: -1, zIndex: 1 },
  tabText: { ...t.typography.bodyStrong, color: palette.textMuted },
  tabTextOn: { color: palette.text },
  panel: {
    borderWidth: 1,
    borderColor: palette.borderStrong,
    borderRadius: t.radius.md,
    borderTopLeftRadius: 0,
    backgroundColor: palette.surface,
    padding: t.spacing.md,
    gap: t.px(0.9),
  },
  label: { ...t.typography.smallStrong, color: palette.text, marginBottom: t.spacing.xs },
  box: {
    height: t.controlTall,
    borderWidth: 1,
    borderColor: palette.borderStrong,
    borderRadius: t.radius.md,
    paddingHorizontal: t.spacing.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: t.spacing.sm,
    backgroundColor: palette.surface,
  },
  boxPressed: { backgroundColor: palette.surfaceAlt },
  boxFocus: { borderColor: palette.primary },
  value: { ...t.typography.body, color: palette.text, flex: 1 },
  placeholder: { color: palette.textMuted },
  input: { flex: 1, ...t.typography.body, color: palette.text, paddingVertical: t.px(0.6), paddingHorizontal: 0 },
  clear: { ...t.typography.body, color: palette.textMuted, textDecorationLine: "underline", paddingVertical: t.spacing.md, alignSelf: "center" },
}));

function SelectField({ label, value, placeholder, onPress }: { label: string; value: string; placeholder: string; onPress: () => void }): React.JSX.Element {
  const styles = useStyles();
  const t = useTokens();
  return (
    <View>
      <Text style={styles.label}>{label}</Text>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value || placeholder}`}
        style={({ pressed }) => [styles.box, pressed ? styles.boxPressed : null]}
      >
        <Text style={[styles.value, value ? null : styles.placeholder]}>
          {value || placeholder}
        </Text>
        <Ionicons name="chevron-down-outline" size={t.iconSmall} color={palette.text} />
      </Pressable>
    </View>
  );
}

/** The full search. Rent: Where, Pickup date, Return date, Make. Buy: Make or model, Where, Maximum price. */
export default function SearchScreen(): React.JSX.Element {
  const styles = useStyles();
  const t = useTokens();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ f?: string }>();
  const [f, setF] = useState<Filters>(() => parseFilters(params.f));
  const [lists, setLists] = useState<Pick<SearchSummary, "cities" | "makes">>({ cities: [], makes: [] });
  const [open, setOpen] = useState<"where" | "make" | null>(null);
  const [focus, setFocus] = useState(false);
  const [makeName, setMakeName] = useState<string | null>(null);
  const [qName, setQName] = useState<string | null>(null);
  const set = (patch: Partial<Filters>): void => setF((prev) => ({ ...prev, ...patch }));
  const rent = f.mode === "rent";
  const suggestPlaces = useCallback(
    async (typed: string) => (await placesApi.suggest(typed, f.mode)).map((s) => ({ value: s.near, label: s.label, count: s.count })),
    [f.mode],
  );

  // Cities that have cars, and makes, with counts, for the lists.
  useEffect(() => {
    let alive = true;
    searchApi
      .run(f.mode, {})
      .then((r) => alive && setLists({ cities: r.cities, makes: r.makes }))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [f.mode]);

  // A make typed as a nickname shows as its proper name.
  useEffect(() => {
    let alive = true;
    if (!f.make) {
      setMakeName(null);
      return;
    }
    searchApi
      .run(f.mode, { make: f.make })
      .then((r) => alive && setMakeName(r.make_label ?? null))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [f.make, f.mode]);

  // Make or model typed as a nickname ("chevy impala") shows as its proper name.
  useEffect(() => {
    let alive = true;
    if (!f.q.trim()) {
      setQName(null);
      return;
    }
    searchApi
      .run(f.mode, { q: f.q })
      .then((r) => alive && setQName(r.q_label ?? null))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [f.q, f.mode]);

  /** Asks for the phone's permission now (the person tapped it), then searches near that position. */
  async function locate(): Promise<string | null> {
    const r = await locateMe();
    if (!r.ok) return r.message;
    await saveMyPosition(r.lat, r.lng);
    set({ city: "", radius: "", lat: r.lat.toFixed(2), lng: r.lng.toFixed(2) });
    setOpen(null);
    return null;
  }

  function show(): void {
    router.dismissTo({ pathname: "/(tabs)/explore", params: { f: JSON.stringify(f) } });
  }

  const makeValue = rent ? f.make : f.q;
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
        <View style={styles.tabs} accessibilityRole="tablist">
          {(["rent", "buy"] as const).map((m) => (
            <Pressable
              key={m}
              onPress={() => set({ mode: m })}
              accessibilityRole="tab"
              accessibilityState={{ selected: f.mode === m }}
              style={[styles.tab, f.mode === m ? styles.tabOn : null]}
            >
              <Text style={[styles.tabText, f.mode === m ? styles.tabTextOn : null]}>{m === "rent" ? "Rent" : "Buy"}</Text>
            </Pressable>
          ))}
        </View>
        <View style={styles.panel}>
          {rent ? null : (
            <SelectField label="Make or model" value={qName || f.q} placeholder="Any make or model" onPress={() => setOpen("make")} />
          )}
          <SelectField label="Where" value={f.city || (f.lat && f.lng ? "Near me" : "")} placeholder="Anywhere" onPress={() => setOpen("where")} />
          {rent ? (
            <>
              <DateRangeFields
                start={f.start}
                end={f.end}
                onChange={(start, end) => set({ start, end: end > start ? end : addDays(start, 1) })}
              />
              <SelectField label="Make" value={makeName || f.make} placeholder="Any make" onPress={() => setOpen("make")} />
            </>
          ) : (
            <View>
              <Text style={styles.label}>Maximum price</Text>
              <View style={[styles.box, focus ? styles.boxFocus : null]}>
                <TextInput
                  value={f.maxPrice}
                  onChangeText={(maxPrice) => set({ maxPrice: maxPrice.replace(/[^0-9]/g, "") })}
                  onFocus={() => setFocus(true)}
                  onBlur={() => setFocus(false)}
                  keyboardType="number-pad"
                  placeholder="Any price"
                  placeholderTextColor={palette.textMuted}
                  style={styles.input}
                  accessibilityLabel="Maximum price"
                  returnKeyType="search"
                  onSubmitEditing={show}
                />
              </View>
            </View>
          )}
          <Button label="Search" onPress={show} />
        </View>
        <Pressable onPress={() => setF({ ...NO_FILTERS, mode: f.mode })} accessibilityRole="button">
          <Text style={styles.clear}>Clear search</Text>
        </Pressable>
      </ScrollView>

      <PickerSheet
        visible={open === "where"}
        title="Where"
        placeholder="Type a city"
        anyLabel="Anywhere"
        selected={f.city || (f.lat && f.lng ? "Near me" : "")}
        options={lists.cities.map((c) => ({ value: c.city, label: `${c.city}, ${c.state}`, count: c.count }))}
        allowTyped
        suggest={suggestPlaces}
        onLocate={rent ? locate : undefined}
        onClose={() => setOpen(null)}
        onPick={(city) => {
          set({ city, radius: "", lat: undefined, lng: undefined });
          setOpen(null);
        }}
      />
      <PickerSheet
        visible={open === "make"}
        title={rent ? "Make" : "Make or model"}
        placeholder={rent ? "Type a make" : "Type a make or model"}
        anyLabel={rent ? "Any make" : "Any make or model"}
        selected={makeValue}
        options={lists.makes.map((m) => ({ value: m.make, label: m.make, count: m.count }))}
        allowTyped
        onClose={() => setOpen(null)}
        onPick={(v) => {
          set(rent ? { make: v } : { q: v });
          setOpen(null);
        }}
      />
    </View>
  );
}
