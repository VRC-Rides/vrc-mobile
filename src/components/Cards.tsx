import { Image, Pressable, StyleSheet, Text, View } from "react-native";

import { mediaUrl, type SaleListing, type Vehicle } from "@/api/vrc";
import { Badge } from "@/components/UI";
import { ERA_LABEL, money } from "@/lib/format";
import { palette, radius, shadow, spacing, typography } from "@/theme/tokens";

function Photo({ uri, label }: { uri: string | null; label: string }): JSX.Element {
  return uri ? (
    <Image source={{ uri }} style={styles.photo} accessibilityLabel={label} resizeMode="cover" />
  ) : (
    <View style={[styles.photo, styles.placeholder]} accessibilityLabel={`${label}, no photo yet`}>
      <Text style={styles.placeholderText}>No photo yet</Text>
    </View>
  );
}

export function CarCard({ car, onPress }: { car: Vehicle; onPress: () => void }): JSX.Element {
  const first = car.images[0];
  const title = `${car.year} ${car.make} ${car.model}`.trim() || car.name;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${title}, ${car.city}`} style={styles.card}>
      <Photo uri={mediaUrl(first?.url ?? first?.image)} label={title} />
      <View style={styles.body}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.meta}>
          {car.city}, {car.state} · {ERA_LABEL[car.era]?.split(" ")[0] ?? car.era}
          {car.instant_book ? " · Instant book" : ""}
        </Text>
        <Text style={styles.price}>
          {car.daily_rate ? `${money(car.daily_rate, car.currency)} / day` : "Price on request"}
        </Text>
      </View>
    </Pressable>
  );
}

export function ListingCard({ listing, onPress }: { listing: SaleListing; onPress: () => void }): JSX.Element {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${listing.title}, ${listing.city}`} style={styles.card}>
      <Photo uri={mediaUrl(listing.images[0]?.url)} label={listing.title} />
      <View style={styles.body}>
        <Text style={styles.title}>{listing.title}</Text>
        <Text style={styles.meta}>
          {listing.city}, {listing.state}
          {listing.mileage != null ? ` · ${listing.mileage.toLocaleString()} ${listing.distance_unit}` : ""}
        </Text>
        <View style={styles.row}>
          <Text style={styles.price}>{money(listing.asking_price, listing.currency)}</Text>
          {listing.status === "under_offer" ? <Badge status="under_offer" /> : null}
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: palette.surface,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: palette.border,
    overflow: "hidden",
    ...shadow.card,
  },
  photo: { width: "100%", aspectRatio: 4 / 3, backgroundColor: palette.surfaceAlt },
  placeholder: { alignItems: "center", justifyContent: "center" },
  placeholderText: { ...typography.small, color: palette.textMuted },
  body: { padding: spacing.md, gap: 2 },
  title: { ...typography.h3, color: palette.text },
  meta: { ...typography.small, color: palette.textMuted },
  price: { ...typography.price, color: palette.text },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
});
