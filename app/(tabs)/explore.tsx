import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { FlatList, Pressable, RefreshControl, Text, View } from "react-native";

import { cars, market, rows, searchApi, type SaleListing, type SearchSummary, type Vehicle } from "@/api/vrc";
import { CardSkeleton, CarCard, ListingCard } from "@/components/Cards";
import { PageHeader } from "@/components/Chrome";
import { DidYouMean } from "@/components/DidYouMean";
import { ErrorState } from "@/components/ErrorState";
import { NoMatch } from "@/components/NoMatch";
import { FilterSheet, SortSheet, sortLabel } from "@/components/SearchSheets";
import { Button } from "@/components/Button";
import { SaveSearchButton } from "@/components/SaveSearchButton";
import { Segmented } from "@/components/UI";
import { VerifyBanner } from "@/components/VerifyBanner";
import { useLoad } from "@/hooks/useLoad";
import { loadMyPlace, useMyPlace } from "@/lib/myPlace";
import { activeTags, filterCount, filterQuery, filterSummary, parseFilters, type Filters } from "@/lib/filters";
import { makeStyles, palette, useTokens } from "@/theme/tokens";

const useStyles = makeStyles((t) => ({
  list: { backgroundColor: palette.bg },
  content: { paddingBottom: t.spacing.xl },
  pad: { paddingHorizontal: t.gutter },
  search: {
    marginHorizontal: t.gutter,
    borderWidth: 1,
    borderColor: palette.borderStrong,
    borderRadius: t.radius.md,
    minHeight: t.controlTall,
    paddingVertical: t.px(0.4),
    paddingHorizontal: t.spacing.md,
    backgroundColor: palette.surface,
    flexDirection: "row",
    alignItems: "center",
    gap: t.spacing.md,
  },
  searchText: { flex: 1 },
  searchLabel: { ...t.typography.small, color: palette.textMuted },
  searchValue: { ...t.typography.bodyStrong, color: palette.text },
  seg: { paddingHorizontal: t.gutter, marginTop: t.px(0.4), marginBottom: t.px(0.5) },
  tools: { flexDirection: "row", gap: t.spacing.sm, paddingHorizontal: t.gutter, marginTop: t.spacing.sm },
  tool: {
    flex: 1,
    minHeight: t.control,
    borderWidth: 1,
    borderColor: palette.borderStrong,
    borderRadius: t.radius.md,
    paddingHorizontal: t.spacing.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: palette.surface,
  },
  toolOn: { backgroundColor: palette.surfaceAlt, borderColor: palette.primary },
  toolText: { ...t.typography.bodyStrong, color: palette.text },
  tags: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: t.spacing.sm, paddingHorizontal: t.gutter, marginTop: t.spacing.sm },
  tag: {
    flexDirection: "row",
    alignItems: "center",
    gap: t.spacing.xs,
    minHeight: t.control,
    borderWidth: 1,
    borderColor: palette.primary,
    borderRadius: t.radius.md,
    paddingHorizontal: t.spacing.sm,
    backgroundColor: palette.surfaceAlt,
  },
  tagText: { ...t.typography.small, color: palette.text },
  clearAll: { ...t.typography.small, color: palette.text, textDecorationLine: "underline", paddingVertical: t.spacing.sm },
  total: { ...t.typography.small, color: palette.textMuted, paddingHorizontal: t.gutter, marginTop: t.spacing.sm, marginBottom: t.spacing.sm },
  gap: { height: t.px(1.5) },
  row: { gap: t.px(1.25), paddingHorizontal: t.gutter },
  cell: { flex: 1 },
  more: { paddingHorizontal: t.gutter, marginTop: t.px(1.5), gap: t.spacing.sm, alignItems: "center" },
  moreError: { ...t.typography.small, color: palette.text },
}));

type Item = Vehicle | SaleListing;
type Page = { results: Item[]; count?: number } | Item[];

interface Result {
  key: string;
  items: Item[];
  /** Matches in all; the list loads 24 at a time. */
  total: number;
  summary: SearchSummary | null;
}

const PAGE = 24;

function pageTotal(page: Page, shown: number): number {
  return !Array.isArray(page) && typeof page.count === "number" ? page.count : shown;
}

/** Results: search summary, filter and sort buttons, removable tags, then photo cards. The full search opens from the summary box. */
export default function ExploreScreen(): React.JSX.Element {
  const styles = useStyles();
  const t = useTokens();
  const router = useRouter();
  const params = useLocalSearchParams<{ mode?: string; f?: string }>();
  const [filters, setFilters] = useState<Filters>(() => parseFilters(params.f, params.mode));
  const [sheet, setSheet] = useState<"filters" | "sort" | null>(null);
  // The place the person searched is remembered, so cars show "12 miles from you" and Nearest can sort.
  const mine = useMyPlace();
  const placeKey = JSON.stringify(filters);
  useEffect(() => {
    const typed = filters.mode === "rent" ? filters.city.trim() : "";
    if (typed && typed !== mine.place) mine.set(typed);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters.city, filters.mode]);

  useEffect(() => {
    setFilters(parseFilters(params.f, params.mode));
  }, [params.f, params.mode]);

  const [extra, setExtra] = useState<{ key: string; items: Item[] }>({ key: "", items: [] });
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreFailed, setMoreFailed] = useState(false);

  const { data, loading, error, reload } = useLoad<Result>(async () => {
    const remembered = await loadMyPlace();
    const q = { ...filterQuery(filters, remembered), limit: String(PAGE), offset: "0" };
    const [list, summary] = await Promise.all([
      filters.mode === "rent" ? cars.search(q) : market.search(q),
      searchApi.run(filters.mode, filterQuery(filters, remembered)).catch(() => null),
    ]);
    const first = rows(list as Page);
    setExtra({ key: "", items: [] });
    return { key: placeKey, items: first, total: pageTotal(list as Page, first.length), summary };
  }, [placeKey]);

  async function showMore(): Promise<void> {
    if (!data || loadingMore) return;
    const key = placeKey;
    const have = extra.key === key ? extra.items : [];
    setLoadingMore(true);
    setMoreFailed(false);
    try {
      const q = { ...filterQuery(filters, await loadMyPlace()), limit: String(PAGE), offset: String(data.items.length + have.length) };
      const next = rows((filters.mode === "rent" ? await cars.search(q) : await market.search(q)) as Page);
      const seen = new Set([...data.items, ...have].map((i) => i.id));
      setExtra({ key, items: [...have, ...next.filter((i) => !seen.has(i.id))] });
    } catch {
      setMoreFailed(true);
    } finally {
      setLoadingMore(false);
    }
  }

  // Cards per row follow the width: as many as fit at least 17rem each, like .cars in app.css.
  const gap = t.px(1.25);
  const inner = t.width - 2 * t.gutter;
  const cols = Math.max(1, Math.floor((inner + gap) / (t.px(17) + gap)));
  // Results of an earlier search are not shown under new choices.
  const fresh = data && data.key === placeKey ? data : null;
  const items = fresh ? [...fresh.items, ...(extra.key === fresh.key ? extra.items : [])] : [];
  const unit = fresh?.summary?.unit ?? "mi";
  const place = fresh?.summary?.place ?? null;
  const makeLabel = fresh?.summary?.make_label ?? null;
  const qLabel = fresh?.summary?.q_label ?? null;
  const tags = activeTags(filters, unit, makeLabel, qLabel);
  const nFilters = filterCount(filters);

  function apply(next: Filters): void {
    router.setParams({ f: JSON.stringify(next) });
  }
  function openSearch(): void {
    router.push({ pathname: "/search", params: { f: JSON.stringify(filters) } });
  }
  function open(item: Vehicle | SaleListing): void {
    if (filters.mode === "rent") {
      router.push({ pathname: "/vehicle/[id]", params: { id: String(item.id), start: filters.start, end: filters.end } });
    } else {
      router.push({ pathname: "/listing/[id]", params: { id: String(item.id) } });
    }
  }

  const header = (
    <View>
      <PageHeader title="Drive the cars they don’t make anymore." badge />
      <VerifyBanner />
      <View style={styles.seg}>
        <Segmented<"rent" | "buy">
          options={[
            { value: "rent", label: "Rent" },
            { value: "buy", label: "Buy" },
          ]}
          value={filters.mode}
          onChange={(mode) => apply({ ...filters, mode })}
        />
      </View>
      <Pressable
        onPress={openSearch}
        style={styles.search}
        accessibilityRole="button"
        accessibilityLabel={`Change search. ${filterSummary(filters, makeLabel, qLabel)}`}
      >
        <View style={styles.searchText}>
          <Text style={styles.searchLabel}>{filters.mode === "rent" ? "Rent a classic" : "Buy a classic"}</Text>
          <Text style={styles.searchValue}>
            {filterSummary(filters, makeLabel, qLabel)}
          </Text>
        </View>
        <Ionicons name="chevron-down-outline" size={t.iconSmall} color={palette.text} />
      </Pressable>
      <View style={styles.tools}>
        <Pressable
          onPress={() => setSheet("filters")}
          style={[styles.tool, nFilters ? styles.toolOn : null]}
          accessibilityRole="button"
          accessibilityLabel={nFilters ? `Filters, ${nFilters} chosen` : "Filters"}
        >
          <Text style={styles.toolText}>{nFilters ? `Filters (${nFilters})` : "Filters"}</Text>
          <Ionicons name="chevron-down-outline" size={t.iconSmall} color={palette.text} />
        </Pressable>
        <Pressable
          onPress={() => setSheet("sort")}
          style={[styles.tool, filters.sort ? styles.toolOn : null]}
          accessibilityRole="button"
          accessibilityLabel={`Sort, ${sortLabel(filters.sort)}`}
        >
          <Text style={styles.toolText}>
            Sort
          </Text>
          <Ionicons name="chevron-down-outline" size={t.iconSmall} color={palette.text} />
        </Pressable>
      </View>
      {tags.length ? (
        <View style={styles.tags}>
          {tags.map((tag) => (
            <Pressable
              key={tag.key}
              onPress={() => apply({ ...filters, ...tag.clear })}
              style={styles.tag}
              accessibilityRole="button"
              accessibilityLabel={`Remove ${tag.label}`}
            >
              <Text style={styles.tagText}>{tag.label}</Text>
              <Ionicons name="close-outline" size={t.iconSmall} color={palette.text} />
            </Pressable>
          ))}
          <Pressable
            onPress={() => apply({ ...filters, ...tags.reduce((all, tag) => ({ ...all, ...tag.clear }), {}) })}
            accessibilityRole="button"
          >
            <Text style={styles.clearAll}>Clear all</Text>
          </Pressable>
        </View>
      ) : null}
      {fresh ? <SaveSearchButton filters={filters} /> : null}
      {place?.ambiguous && place.choices?.length ? (
        <DidYouMean choices={place.choices} onPick={(near) => apply({ ...filters, city: near, radius: "" })} />
      ) : null}
      {fresh && fresh.items.length ? (
        <Text style={styles.total}>
          {fresh.total} {fresh.total === 1 ? "car" : "cars"}
        </Text>
      ) : (
        <View style={{ height: t.spacing.md }} />
      )}
    </View>
  );

  if (error && !data) {
    return <ErrorState message={error} onRetry={reload} />;
  }

  const sheets = (
    <>
      <FilterSheet
        visible={sheet === "filters"}
        filters={filters}
        unit={unit}
        onClose={() => setSheet(null)}
        onApply={(f) => {
          setSheet(null);
          apply(f);
        }}
      />
      <SortSheet
        visible={sheet === "sort"}
        nearest={filters.mode === "rent" && !!(filters.city.trim() || mine.place)}
        value={filters.sort === "newest" ? "" : filters.sort}
        onClose={() => setSheet(null)}
        onPick={(sort) => {
          setSheet(null);
          apply({ ...filters, sort });
        }}
      />
    </>
  );

  const empty =
    !fresh ? (
      <View style={styles.pad}>
        <CardSkeleton />
        <View style={styles.gap} />
        <CardSkeleton />
      </View>
    ) : (
      <View style={styles.pad}>
        {fresh.summary ? (
          <NoMatch summary={fresh.summary} filters={filters} onFilters={apply} onOpen={open} />
        ) : (
          <Text style={{ ...t.typography.body, color: palette.text }}>No cars match. Try another city or remove a filter.</Text>
        )}
      </View>
    );

  return (
    <>
      <FlatList
        key={`${filters.mode}-${cols}`}
        style={styles.list}
        contentContainerStyle={styles.content}
        numColumns={cols}
        columnWrapperStyle={cols > 1 ? styles.row : undefined}
        data={items}
        keyExtractor={(item) => `${filters.mode}-${item.id}`}
        ListHeaderComponent={header}
        refreshControl={<RefreshControl refreshing={loading && !!data} onRefresh={reload} />}
        ListEmptyComponent={empty}
        ListFooterComponent={
          fresh && items.length < fresh.total ? (
            <View style={styles.more}>
              <Text style={styles.total}>
                Showing {items.length} of {fresh.total}
              </Text>
              {moreFailed ? <Text style={styles.moreError}>We couldn’t load more cars. Try again.</Text> : null}
              <Button label="Show more" variant="secondary" onPress={() => void showMore()} loading={loadingMore} />
            </View>
          ) : undefined
        }
        renderItem={({ item }) => (
          <View style={[styles.cell, cols === 1 ? styles.pad : null]}>
            {filters.mode === "rent" ? (
              <CarCard car={item as Vehicle} place={place} unit={unit} onPress={() => open(item)} />
            ) : (
              <ListingCard listing={item as SaleListing} place={place} unit={unit} onPress={() => open(item)} />
            )}
          </View>
        )}
        ItemSeparatorComponent={() => <View style={styles.gap} />}
      />
      {sheets}
    </>
  );
}
