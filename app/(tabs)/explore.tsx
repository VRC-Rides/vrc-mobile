import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { FlatList, RefreshControl, ScrollView, StyleSheet, View } from "react-native";

import { cars, market, rows, type SaleListing, type Vehicle } from "@/api/vrc";
import { Button } from "@/components/Button";
import { CarCard, ListingCard } from "@/components/Cards";
import { ErrorState } from "@/components/ErrorState";
import { TextField } from "@/components/TextField";
import { VerifyBanner } from "@/components/VerifyBanner";
import { Chip, Empty, Loading, Segmented } from "@/components/UI";
import { useLoad } from "@/hooks/useLoad";
import { palette, spacing } from "@/theme/tokens";

type Mode = "rent" | "buy";
const ERAS = [
  { value: "", label: "All eras" },
  { value: "vintage", label: "Vintage" },
  { value: "classic", label: "Classic" },
  { value: "retro", label: "Retro" },
];
const COUNTRIES = [
  { value: "", label: "USA & Canada" },
  { value: "US", label: "USA" },
  { value: "CA", label: "Canada" },
];

/** Rent / Buy switch with the main filters; the full filter set lives on the web. */
export default function ExploreScreen(): JSX.Element {
  const router = useRouter();
  const params = useLocalSearchParams<{ mode?: string }>();
  const [mode, setMode] = useState<Mode>(params.mode === "buy" ? "buy" : "rent");
  const [city, setCity] = useState("");
  const [era, setEra] = useState("");
  const [country, setCountry] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [applied, setApplied] = useState({ city: "", maxPrice: "" });

  const filters = {
    city: applied.city || undefined,
    era: era || undefined,
    country: country || undefined,
    price_max: applied.maxPrice || undefined,
    sort: "newest",
  };
  const { data, loading, error, reload } = useLoad<(Vehicle | SaleListing)[]>(
    async () => (mode === "rent" ? rows(await cars.search(filters)) : rows(await market.search(filters))),
    [mode, era, country, applied.city, applied.maxPrice],
  );

  const header = (
    <View style={styles.header}>
      <VerifyBanner />
      <Segmented<Mode>
        options={[
          { value: "rent", label: "Rent" },
          { value: "buy", label: "Buy" },
        ]}
        value={mode}
        onChange={setMode}
      />
      <View style={styles.row}>
        <View style={styles.flex}>
          <TextField label="City" value={city} onChangeText={setCity} placeholder="Any city" returnKeyType="search" onSubmitEditing={() => setApplied({ city, maxPrice })} />
        </View>
        <View style={styles.flex}>
          <TextField
            label={mode === "rent" ? "Max per day" : "Max price"}
            value={maxPrice}
            onChangeText={setMaxPrice}
            keyboardType="number-pad"
            placeholder="Any"
            onSubmitEditing={() => setApplied({ city, maxPrice })}
          />
        </View>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {ERAS.map((e) => (
          <Chip key={e.value || "all"} label={e.label} selected={era === e.value} onPress={() => setEra(e.value)} />
        ))}
        {COUNTRIES.map((c) => (
          <Chip key={c.value || "both"} label={c.label} selected={country === c.value} onPress={() => setCountry(c.value)} />
        ))}
      </ScrollView>
      <Button label="Search" variant="secondary" onPress={() => setApplied({ city, maxPrice })} />
    </View>
  );

  if (error && !data) {
    return <ErrorState message={error} onRetry={reload} />;
  }

  return (
    <FlatList
      style={styles.list}
      contentContainerStyle={styles.content}
      data={data ?? []}
      keyExtractor={(item) => `${mode}-${item.id}`}
      ListHeaderComponent={header}
      refreshControl={<RefreshControl refreshing={loading && !!data} onRefresh={reload} />}
      ListEmptyComponent={
        loading ? (
          <Loading />
        ) : (
          <Empty
            title={mode === "rent" ? "No cars match yet" : "No cars for sale match yet"}
            body="Try another city or era."
          />
        )
      }
      renderItem={({ item }) =>
        mode === "rent" ? (
          <CarCard car={item as Vehicle} onPress={() => router.push({ pathname: "/vehicle/[id]", params: { id: String(item.id) } })} />
        ) : (
          <ListingCard
            listing={item as SaleListing}
            onPress={() => router.push({ pathname: "/listing/[id]", params: { id: String(item.id) } })}
          />
        )
      }
      ItemSeparatorComponent={() => <View style={{ height: spacing.md }} />}
    />
  );
}

const styles = StyleSheet.create({
  list: { backgroundColor: palette.bg },
  content: { padding: spacing.md, gap: spacing.md },
  header: { gap: spacing.md, marginBottom: spacing.md },
  row: { flexDirection: "row", gap: spacing.sm },
  flex: { flex: 1 },
  chips: { gap: spacing.sm },
});
