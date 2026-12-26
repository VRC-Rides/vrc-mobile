import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { FlatList, Pressable, RefreshControl, Text, View } from "react-native";

import { cars, market, rows, type SaleListing, type Vehicle } from "@/api/vrc";
import { CarCard, ListingCard } from "@/components/Cards";
import { PageHeader } from "@/components/Chrome";
import { ErrorState } from "@/components/ErrorState";
import { VerifyBanner } from "@/components/VerifyBanner";
import { Empty, Loading, Segmented } from "@/components/UI";
import { useLoad } from "@/hooks/useLoad";
import { filterQuery, filterSummary, parseFilters, type Filters } from "@/lib/filters";
import { makeStyles, palette, useTokens } from "@/theme/tokens";

const useStyles = makeStyles((t) => ({
  list: { backgroundColor: palette.bg },
  content: { paddingBottom: t.spacing.xl },
  pad: { paddingHorizontal: t.gutter },
  search: {
    marginHorizontal: t.gutter,
    flexDirection: "row",
    alignItems: "center",
    gap: t.px(0.8),
    borderWidth: 1,
    borderColor: palette.borderStrong,
    borderRadius: t.radius.md,
    paddingVertical: t.px(0.55),
    paddingHorizontal: t.px(0.85),
    backgroundColor: palette.surface,
  },
  searchText: { flex: 1 },
  searchTitle: { ...t.typography.bodyStrong, color: palette.text },
  searchSub: { ...t.typography.small, color: palette.textMuted },
  seg: { paddingHorizontal: t.gutter, marginTop: t.px(0.4), marginBottom: t.px(0.5) },
  gap: { height: t.px(1.5) },
  row: { gap: t.px(1.25), paddingHorizontal: t.gutter },
  cell: { flex: 1 },
}));

/** Badge and headline, one search row, Rent or Buy, then photo cards. Filters live on the Search screen. */
export default function ExploreScreen(): JSX.Element {
  const styles = useStyles();
  const t = useTokens();
  const router = useRouter();
  const params = useLocalSearchParams<{ mode?: string; f?: string }>();
  const [filters, setFilters] = useState<Filters>(() => parseFilters(params.f, params.mode));

  useEffect(() => {
    setFilters(parseFilters(params.f, params.mode));
  }, [params.f, params.mode]);

  const { data, loading, error, reload } = useLoad<(Vehicle | SaleListing)[]>(
    async () =>
      filters.mode === "rent" ? rows(await cars.search(filterQuery(filters))) : rows(await market.search(filterQuery(filters))),
    [JSON.stringify(filters)],
  );

  // Cards per row follow the width: as many as fit at least 17rem each, like .cars in app.css.
  const gap = t.px(1.25);
  const inner = t.width - 2 * t.gutter;
  const cols = Math.max(1, Math.floor((inner + gap) / (t.px(17) + gap)));

  function openSearch(): void {
    router.push({ pathname: "/search", params: { f: JSON.stringify(filters) } });
  }

  const header = (
    <View>
      <PageHeader title="Drive the cars they don’t make anymore." badge />
      <VerifyBanner />
      <Pressable
        onPress={openSearch}
        style={styles.search}
        accessibilityRole="button"
        accessibilityLabel={`Find a classic. ${filterSummary(filters)}`}
      >
        <Ionicons name="search-outline" size={t.icon} color={palette.text} />
        <View style={styles.searchText}>
          <Text style={styles.searchTitle}>Find a classic</Text>
          <Text style={styles.searchSub} numberOfLines={1}>
            {filterSummary(filters)}
          </Text>
        </View>
      </Pressable>
      <View style={styles.seg}>
        <Segmented<"rent" | "buy">
          options={[
            { value: "rent", label: "Rent" },
            { value: "buy", label: "Buy" },
          ]}
          value={filters.mode}
          onChange={(mode) => router.setParams({ f: JSON.stringify({ ...filters, mode }) })}
        />
      </View>
    </View>
  );

  if (error && !data) {
    return <ErrorState message={error} onRetry={reload} />;
  }

  return (
    <FlatList
      key={`${filters.mode}-${cols}`}
      style={styles.list}
      contentContainerStyle={styles.content}
      numColumns={cols}
      columnWrapperStyle={cols > 1 ? styles.row : undefined}
      data={data ?? []}
      keyExtractor={(item) => `${filters.mode}-${item.id}`}
      ListHeaderComponent={header}
      refreshControl={<RefreshControl refreshing={loading && !!data} onRefresh={reload} />}
      ListEmptyComponent={
        loading ? (
          <Loading />
        ) : (
          <View style={styles.pad}>
            <Empty
              title={filters.mode === "rent" ? "No cars match yet" : "No cars for sale match yet"}
              body="Try another city or era."
            />
          </View>
        )
      }
      renderItem={({ item }) => (
        <View style={[styles.cell, cols === 1 ? styles.pad : null]}>
          {filters.mode === "rent" ? (
            <CarCard car={item as Vehicle} onPress={() => router.push({ pathname: "/vehicle/[id]", params: { id: String(item.id) } })} />
          ) : (
            <ListingCard
              listing={item as SaleListing}
              onPress={() => router.push({ pathname: "/listing/[id]", params: { id: String(item.id) } })}
            />
          )}
        </View>
      )}
      ItemSeparatorComponent={() => <View style={styles.gap} />}
    />
  );
}
