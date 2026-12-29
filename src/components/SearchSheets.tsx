import { Ionicons } from "@expo/vector-icons";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Modal, Pressable, ScrollView, Switch, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { searchApi, type SearchFacets, type SearchSummary } from "@/api/vrc";
import { Button } from "@/components/Button";
import { Chip } from "@/components/UI";
import { ERAS } from "@/lib/format";
import { NO_FILTERS, defaultRadiusKm, filterQuery, radiusChoices, type Filters } from "@/lib/filters";
import { makeStyles, palette, useTokens } from "@/theme/tokens";

/** Full-height sheet: title and Close at the top, content that scrolls, a fixed bottom row. */
export function Sheet({ visible, title, onClose, footer, children, scroll = true }: {
  visible: boolean;
  title: string;
  onClose: () => void;
  footer?: ReactNode;
  children: ReactNode;
  scroll?: boolean;
}): React.JSX.Element {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const t = useTokens();
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={[styles.root, { paddingTop: insets.top }]}>
        <View style={styles.head}>
          <Text style={styles.title} accessibilityRole="header">
            {title}
          </Text>
          <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel={`Close ${title}`} style={styles.closeBtn}>
            <Text style={styles.link}>Close</Text>
          </Pressable>
        </View>
        {scroll ? (
          <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent} keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
        ) : (
          <View style={styles.body}>{children}</View>
        )}
        {footer ? <View style={[styles.foot, { paddingBottom: Math.max(insets.bottom, t.spacing.md) }]}>{footer}</View> : null}
      </View>
    </Modal>
  );
}

export interface PickOption {
  value: string;
  label: string;
  count?: number;
}

/** A list that filters as you type: cities for Where, makes for Make. Typed words can be used as they are. */
export function PickerSheet({ visible, title, placeholder, options, selected, anyLabel, allowTyped, suggest, onLocate, onPick, onClose }: {
  visible: boolean;
  title: string;
  placeholder: string;
  options: PickOption[];
  selected: string;
  /** Row that clears the choice, such as "Anywhere". */
  anyLabel: string;
  allowTyped?: boolean;
  /** Asked (after a short pause) for more choices as you type, such as real towns; its answer replaces the list. */
  suggest?: (typed: string) => Promise<PickOption[]>;
  /** Adds "Use my location". Returns a plain message when it did not work (the sheet stays open), or null when done. */
  onLocate?: () => Promise<string | null>;
  onPick: (value: string) => void;
  onClose: () => void;
}): React.JSX.Element {
  const styles = useStyles();
  const [text, setText] = useState("");
  useEffect(() => {
    if (visible) setText("");
  }, [visible]);
  const [remote, setRemote] = useState<PickOption[] | null>(null);
  const [locating, setLocating] = useState(false);
  const [locateMessage, setLocateMessage] = useState<string | null>(null);
  useEffect(() => {
    if (visible) setLocateMessage(null);
  }, [visible]);
  async function locate(): Promise<void> {
    if (!onLocate || locating) return;
    setLocating(true);
    setLocateMessage(null);
    setLocateMessage(await onLocate());
    setLocating(false);
  }
  // The lookup itself failed (network or server): say so, which is not the same as "nothing matches".
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const word = text.trim();
    if (!suggest || word.length < 2) return;
    let alive = true;
    const timer = setTimeout(() => {
      suggest(word)
        .then((found) => {
          if (!alive) return;
          setFailed(false);
          setRemote(found.length ? found : null);
        })
        .catch(() => {
          if (!alive) return;
          setFailed(true);
          setRemote(null);
        });
    }, 200);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [text, suggest]);
  const asking = Boolean(suggest) && text.trim().length >= 2;
  const shown = useMemo(() => {
    const needle = text.trim().toLowerCase();
    if (asking && remote) return remote;
    return needle ? options.filter((o) => o.label.toLowerCase().includes(needle) || o.value.toLowerCase().includes(needle)) : options;
  }, [options, text, asking, remote]);
  const typed = text.trim();
  const lookupFailed = failed && asking;
  const exact = options.some((o) => o.value.toLowerCase() === typed.toLowerCase());
  return (
    <Sheet visible={visible} title={title} onClose={onClose} scroll={false}>
      <View style={styles.searchBox}>
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder={placeholder}
          placeholderTextColor={palette.textMuted}
          style={styles.input}
          autoCapitalize="words"
          autoCorrect={false}
          accessibilityLabel={placeholder}
        />
      </View>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.listContent}>
        {onLocate && !typed ? (
          <Pressable onPress={() => void locate()} accessibilityRole="button" style={styles.rowItem}>
            <Text style={styles.rowText}>{locating ? "Finding where you are" : "Use my location"}</Text>
          </Pressable>
        ) : null}
        {locateMessage ? <Text style={styles.none}>{locateMessage}</Text> : null}
        {!typed ? (
          <Pressable onPress={() => onPick("")} accessibilityRole="button" style={styles.rowItem}>
            <Text style={[styles.rowText, !selected ? styles.rowOn : null]}>{anyLabel}</Text>
          </Pressable>
        ) : null}
        {(allowTyped || lookupFailed) && typed && !exact ? (
          <Pressable onPress={() => onPick(typed)} accessibilityRole="button" style={styles.rowItem}>
            <Text style={styles.rowText}>Use “{typed}”</Text>
          </Pressable>
        ) : null}
        {shown.map((o) => (
          <Pressable
            key={o.value}
            onPress={() => onPick(o.value)}
            accessibilityRole="button"
            accessibilityState={{ selected: o.value === selected }}
            style={styles.rowItem}
          >
            <Text style={[styles.rowText, o.value === selected ? styles.rowOn : null]}>{o.label}</Text>
            {o.count ? <Text style={styles.count}>{o.count}</Text> : null}
          </Pressable>
        ))}
        {lookupFailed ? <Text style={styles.none}>Could not look up towns. You can still search.</Text> : null}
        {!shown.length && !lookupFailed && !(allowTyped && typed) ? <Text style={styles.none}>Nothing matches “{typed}”.</Text> : null}
      </ScrollView>
    </Sheet>
  );
}

const SORTS = [
  { value: "", label: "Newest" },
  { value: "price", label: "Price, low to high" },
  { value: "-price", label: "Price, high to low" },
  { value: "-year", label: "Year, newest first" },
  { value: "year", label: "Year, oldest first" },
];
const NEAREST = { value: "nearest", label: "Nearest to me" };
export const sortLabel = (v: string): string => [...SORTS, NEAREST].find((s) => s.value === (v === "newest" ? "" : v))?.label ?? "Newest";

/** `nearest` adds "Nearest to me"; offer it only when the person has a place. */
export function SortSheet({ visible, value, onPick, onClose, nearest = false }: { visible: boolean; value: string; onPick: (v: string) => void; onClose: () => void; nearest?: boolean }): React.JSX.Element {
  const styles = useStyles();
  const t = useTokens();
  return (
    <Sheet visible={visible} title="Sort" onClose={onClose}>
      {(nearest ? [SORTS[0]!, NEAREST, ...SORTS.slice(1)] : SORTS).map((s) => (
        <Pressable
          key={s.value || "newest"}
          onPress={() => onPick(s.value)}
          accessibilityRole="button"
          accessibilityState={{ selected: s.value === value }}
          style={styles.rowItem}
        >
          <Text style={[styles.rowText, s.value === value ? styles.rowOn : null]}>{s.label}</Text>
          {s.value === value ? <Ionicons name="checkmark-outline" size={t.iconSmall} color={palette.primary} /> : null}
        </Pressable>
      ))}
    </Sheet>
  );
}

/** Make, year, price, gearbox, era, instant book and distance. The button shows how many cars match right now. */
export function FilterSheet({ visible, filters, unit, onApply, onClose }: {
  visible: boolean;
  filters: Filters;
  unit: "mi" | "km";
  onApply: (f: Filters) => void;
  onClose: () => void;
}): React.JSX.Element {
  const styles = useStyles();
  const [draft, setDraft] = useState<Filters>(filters);
  const [total, setTotal] = useState<number | null>(null);
  const [makes, setMakes] = useState<SearchSummary["makes"]>([]);
  const [facets, setFacets] = useState<SearchFacets | null>(null);
  const set = (patch: Partial<Filters>): void => setDraft((d) => ({ ...d, ...patch }));
  const rent = draft.mode === "rent";
  const cur = unit === "km" ? "CA$" : "$";

  useEffect(() => {
    if (visible) setDraft(filters);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  useEffect(() => {
    if (!visible) return;
    let alive = true;
    setTotal(null);
    const timer = setTimeout(() => {
      searchApi
        .run(draft.mode, filterQuery(draft))
        .then((r) => {
          if (!alive) return;
          setTotal(r.total);
          setMakes(r.makes);
          setFacets(r.facets ?? null);
        })
        .catch(() => alive && setTotal(null));
    }, 250);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [draft, visible]);

  const label = total === null ? "Show cars" : `Show ${total} ${total === 1 ? "car" : "cars"}`;
  const numeric = (v: string): string => v.replace(/[^0-9]/g, "");

  const pair = (a: { label: string; value: string; on: (v: string) => void }, b: { label: string; value: string; on: (v: string) => void }): React.JSX.Element => (
    <View style={styles.pair}>
      {[a, b].map((x) => (
        <View key={x.label} style={styles.pairCell}>
          <Text style={styles.label}>{x.label}</Text>
          <TextInput
            value={x.value}
            onChangeText={(v) => x.on(numeric(v))}
            keyboardType="number-pad"
            placeholder="Any"
            placeholderTextColor={palette.textMuted}
            style={styles.input}
            accessibilityLabel={x.label}
          />
        </View>
      ))}
    </View>
  );

  return (
    <Sheet
      visible={visible}
      title="Filters"
      onClose={onClose}
      footer={
        <View style={styles.footRow}>
          <Pressable onPress={() => setDraft({ ...NO_FILTERS, mode: draft.mode, city: draft.city, q: draft.q, start: draft.start, end: draft.end, sort: draft.sort })} accessibilityRole="button" style={styles.closeBtn}>
            <Text style={styles.link}>Clear</Text>
          </Pressable>
          <View style={styles.showBtn}>
            <Button label={label} onPress={() => onApply(draft)} />
          </View>
        </View>
      }
    >
      <Text style={styles.group}>Make</Text>
      <View style={styles.chips}>
        <Chip label="Any" selected={!draft.make} onPress={() => set({ make: "" })} />
        {total !== null && !makes.length ? <Text style={styles.small}>No make matches these choices.</Text> : null}
        {makes.map((m) => (
          <Chip key={m.make} label={`${m.make} (${m.count})`} selected={draft.make === m.make} onPress={() => set({ make: m.make })} />
        ))}
      </View>

      <Text style={styles.group}>Year</Text>
      {pair(
        { label: "From", value: draft.yearMin, on: (v) => set({ yearMin: v }) },
        { label: "To", value: draft.yearMax, on: (v) => set({ yearMax: v }) },
      )}
      <View style={styles.chips}>
        {(facets?.year ?? []).map((y) => {
          const min = String(y.year_min ?? "");
          const max = String(y.year_max ?? "");
          return <Chip key={y.label} label={`${y.label} (${y.count})`} selected={draft.yearMin === min && draft.yearMax === max} onPress={() => set({ yearMin: min, yearMax: max })} />;
        })}
      </View>

      <Text style={styles.group}>{rent ? `Price a day (${cur})` : `Price (${cur})`}</Text>
      {pair(
        { label: "From", value: draft.priceMin, on: (v) => set({ priceMin: v }) },
        { label: "To", value: draft.maxPrice, on: (v) => set({ maxPrice: v }) },
      )}
      <View style={styles.chips}>
        {(facets?.price ?? []).map((p) => {
          const min = p.price_min ?? "";
          const max = p.price_max ?? "";
          return <Chip key={p.label} label={`${p.label} (${p.count})`} selected={draft.priceMin === min && draft.maxPrice === max} onPress={() => set({ priceMin: min, maxPrice: max })} />;
        })}
      </View>

      <Text style={styles.group}>Transmission</Text>
      <View style={styles.chips}>
        <Chip label="Any" selected={!draft.transmission} onPress={() => set({ transmission: "" })} />
        {(facets?.transmission ?? []).map((g) => (
          <Chip key={g.value} label={`${g.label} (${g.count})`} selected={draft.transmission === g.value} onPress={() => set({ transmission: g.value })} />
        ))}
      </View>

      <Text style={styles.group}>Era</Text>
      <View style={styles.chips}>
        <Chip label="Any" selected={!draft.era} onPress={() => set({ era: "" })} />
        {(facets?.era ?? ERAS).map((e) => (
          <Chip key={e.code} label={`${e.label}, ${e.years}${e.count != null ? ` (${e.count})` : ""}`} selected={draft.era === e.code} onPress={() => set({ era: e.code })} />
        ))}
      </View>

      {draft.city.trim() ? (
        <>
          <Text style={styles.group}>Distance from {draft.city.trim()}</Text>
          <View style={styles.chips}>
            {radiusChoices(unit).map((r) => (
              <Chip key={r.label} label={r.label} selected={(draft.radius || String(defaultRadiusKm(unit))) === String(r.km)} onPress={() => set({ radius: String(r.km) })} />
            ))}
          </View>
        </>
      ) : null}

      {rent ? (
        <View style={styles.switchRow}>
          <View style={styles.rowFlex}>
            <Text style={styles.rowText}>Instant book</Text>
            <Text style={styles.small}>Book at once, no wait for the owner.</Text>
          </View>
          <Switch
            value={draft.instant}
            onValueChange={(instant) => set({ instant })}
            trackColor={{ true: palette.primary, false: palette.borderStrong }}
            accessibilityLabel="Instant book"
          />
        </View>
      ) : null}
    </Sheet>
  );
}

const useStyles = makeStyles((t) => ({
  root: { flex: 1, backgroundColor: palette.bg },
  head: { flexDirection: "row", alignItems: "center", paddingHorizontal: t.gutter, minHeight: t.controlTall, gap: t.spacing.md },
  title: { ...t.typography.h1, color: palette.text, flex: 1 },
  closeBtn: { minHeight: t.control, justifyContent: "center" },
  link: { ...t.typography.body, color: palette.text, textDecorationLine: "underline" },
  body: { flex: 1 },
  bodyContent: { paddingHorizontal: t.gutter, paddingBottom: t.spacing.lg },
  foot: { borderTopWidth: 1, borderTopColor: palette.border, paddingHorizontal: t.gutter, paddingTop: t.spacing.md, backgroundColor: palette.bg },
  footRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: t.spacing.md },
  showBtn: { flexGrow: 1, flexShrink: 1, flexBasis: t.px(10) },
  searchBox: { paddingHorizontal: t.gutter, paddingBottom: t.spacing.sm },
  input: {
    minHeight: t.controlTall,
    borderWidth: 1,
    borderColor: palette.borderStrong,
    borderRadius: t.radius.md,
    paddingHorizontal: t.spacing.md,
    color: palette.text,
    backgroundColor: palette.surface,
    ...t.typography.body,
  },
  listContent: { paddingHorizontal: t.gutter, paddingBottom: t.spacing.lg },
  rowItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: t.spacing.md,
    minHeight: t.controlTall,
    borderBottomWidth: 1,
    borderBottomColor: palette.border,
  },
  rowText: { ...t.typography.body, color: palette.text },
  rowOn: { fontFamily: t.typography.bodyStrong.fontFamily, color: palette.primary },
  rowFlex: { flex: 1 },
  count: { ...t.typography.small, color: palette.textMuted },
  none: { ...t.typography.body, color: palette.textMuted, paddingVertical: t.spacing.md },
  group: { ...t.typography.h3, color: palette.text, marginTop: t.spacing.lg, marginBottom: t.spacing.sm },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: t.spacing.sm, marginTop: t.spacing.sm },
  pair: { flexDirection: "row", gap: t.spacing.sm },
  pairCell: { flex: 1, gap: t.spacing.xs },
  label: { ...t.typography.smallStrong, color: palette.text },
  small: { ...t.typography.small, color: palette.textMuted },
  switchRow: { flexDirection: "row", alignItems: "center", gap: t.spacing.md, marginTop: t.spacing.lg, borderTopWidth: 1, borderTopColor: palette.border, paddingTop: t.spacing.md },
}));
