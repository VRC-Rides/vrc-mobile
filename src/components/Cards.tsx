import { Image, Pressable, Text, View } from "react-native";

import { mediaUrl, type SaleListing, type Vehicle } from "@/api/vrc";
import { Badge } from "@/components/UI";
import { money } from "@/lib/format";
import { makeStyles, palette } from "@/theme/tokens";

function Photo({ uri, label }: { uri: string | null; label: string }): JSX.Element {
  const styles = useStyles();
  return uri ? (
    <Image source={{ uri }} style={styles.photo} accessibilityLabel={label} resizeMode="cover" />
  ) : (
    <View style={[styles.photo, styles.placeholder]} accessibilityLabel={`${label}, no photo yet`}>
      <Text style={styles.placeholderText}>No photo yet</Text>
    </View>
  );
}

/** One large photo, name and price on one line, place below in grey. */
export function CarCard({ car, onPress }: { car: Vehicle; onPress: () => void }): JSX.Element {
  const styles = useStyles();
  const first = car.images[0];
  const title = `${car.year} ${car.make} ${car.model}`.trim() || car.name;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${title}, ${car.city}`} style={styles.card}>
      <Photo uri={mediaUrl(first?.url ?? first?.image)} label={title} />
      <View style={styles.row}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.price}>
          {car.daily_rate ? money(car.daily_rate, car.currency) : "On request"}
          {car.daily_rate ? <Text style={styles.unit}> a day</Text> : null}
        </Text>
      </View>
      <Text style={styles.meta}>
        {car.city}, {car.state}
      </Text>
    </Pressable>
  );
}

export function ListingCard({ listing, onPress }: { listing: SaleListing; onPress: () => void }): JSX.Element {
  const styles = useStyles();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${listing.title}, ${listing.city}`} style={styles.card}>
      <Photo uri={mediaUrl(listing.images[0]?.url)} label={listing.title} />
      <View style={styles.row}>
        <Text style={styles.title}>{listing.title}</Text>
        <Text style={styles.price}>{money(listing.asking_price, listing.currency)}</Text>
      </View>
      <View style={styles.row}>
        <Text style={styles.meta}>
          {listing.city}, {listing.state}
        </Text>
        {listing.status === "under_offer" ? <Badge status="under_offer" /> : null}
      </View>
    </Pressable>
  );
}

const useStyles = makeStyles((t) => ({
  card: { gap: t.px(0.12) },
  photo: { width: "100%", aspectRatio: 3 / 2, backgroundColor: palette.surfaceAlt, borderRadius: t.radius.sm },
  placeholder: { alignItems: "center", justifyContent: "center" },
  placeholderText: { ...t.typography.small, color: palette.textMuted },
  row: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "baseline", columnGap: t.spacing.md, marginTop: t.spacing.sm },
  title: { ...t.typography.h3, color: palette.text, flexShrink: 1 },
  price: { ...t.typography.price, color: palette.text },
  unit: { ...t.typography.small, color: palette.textMuted },
  meta: { ...t.typography.small, color: palette.textMuted },
}));
