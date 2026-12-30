import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";

import type { SaleListing, Vehicle } from "@/api/vrc";
import { CarPhotos } from "@/components/CarPhotos";
import { PhotoViewer } from "@/components/PhotoViewer";
import { Badge } from "@/components/UI";
import { useSaved } from "@/hooks/useSaved";
import { distanceText } from "@/lib/filters";
import { cityRegion, distanceFromYou, localityText, money, seatsLabel } from "@/lib/format";
import { fullPhotos, sizedPhotos } from "@/lib/photos";
import { makeStyles, palette, useTokens } from "@/theme/tokens";

interface Place {
  place?: { city: string | null } | null;
  unit?: "mi" | "km" | null;
}

interface CardProps {
  title: string;
  price: string;
  priceUnit?: string;
  where: string;
  /** "12 miles from you", when the person has a place. */
  distance?: string;
  facts: string;
  photos: string[];
  /** Larger copies for the full-screen viewer. */
  full?: string[];
  target: { vehicle?: number; sale_listing?: number };
  badge?: "under_offer" | null;
  onOpen: () => void;
}

function Heart({ target, label }: { target: CardProps["target"]; label: string }): React.JSX.Element {
  const styles = useStyles();
  const t = useTokens();
  const fav = useSaved(target);
  return (
    <Pressable
      onPress={fav.toggle}
      style={styles.heart}
      accessibilityRole="button"
      accessibilityLabel={fav.saved ? `Remove ${label} from saved` : `Save ${label}`}
      accessibilityState={{ selected: fav.saved }}
    >
      <Ionicons name={fav.saved ? "heart" : "heart-outline"} size={t.iconSmall} color={fav.saved ? palette.primary : palette.text} />
    </Pressable>
  );
}

/** Photos you can step through, then name, price, place and facts. The photo opens the viewer; the text opens the car. */
function Card({ title, price, priceUnit, where, distance, facts, photos, full, target, badge, onOpen }: CardProps): React.JSX.Element {
  const styles = useStyles();
  const [viewer, setViewer] = useState<number | null>(null);
  return (
    <View style={styles.card}>
      <View>
        <CarPhotos photos={photos} label={title} onOpen={(i) => setViewer(i)} />
        <Heart target={target} label={title} />
      </View>
      <Pressable onPress={onOpen} accessibilityRole="button" accessibilityLabel={`${title}, ${where}`} style={styles.text}>
        <View style={styles.row}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.price}>
            {price}
            {priceUnit ? <Text style={styles.unit}> {priceUnit}</Text> : null}
          </Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.meta}>{where}</Text>
          {badge ? <Badge status={badge} /> : null}
        </View>
        {distance ? <Text style={styles.meta}>{distance}</Text> : null}
        {facts ? <Text style={styles.meta}>{facts}</Text> : null}
      </Pressable>
      <PhotoViewer
        visible={viewer !== null}
        photos={full ?? photos}
        start={viewer ?? 0}
        title={title}
        price={`${price}${priceUnit ? ` ${priceUnit}` : ""}`}
        onClose={() => setViewer(null)}
        onViewCar={() => {
          setViewer(null);
          onOpen();
        }}
      />
    </View>
  );
}

const cap = (s: string): string => (s ? s.charAt(0).toUpperCase() + s.slice(1) : "");

export function CarCard({ car, place, unit, onPress }: { car: Vehicle; onPress: () => void } & Place): React.JSX.Element {
  const width = useTokens().width;
  const title = `${car.year} ${car.make} ${car.model}`.trim() || car.name;
  // The API's own words win: neighborhood and city, then "12 miles from you". Without them, the older search wording.
  const fromYou = car.distance_text ? distanceFromYou(car) : null;
  const near = fromYou ? null : distanceText(car.distance_km, car.city, place, unit ?? "mi");
  const locality = localityText(car);
  const seats = seatsLabel(car.seats);
  return (
    <Card
      title={title}
      price={car.daily_rate ? money(car.daily_rate, car.currency) : "On request"}
      priceUnit={car.daily_rate ? "a day" : undefined}
      where={near ?? locality}
      distance={fromYou ?? undefined}
      facts={[cap(car.transmission), seats].filter(Boolean).join(", ")}
      photos={sizedPhotos(car.images, width)}
      full={fullPhotos(car.images)}
      target={{ vehicle: car.id }}
      onOpen={onPress}
    />
  );
}

export function ListingCard({ listing, place, unit, onPress }: { listing: SaleListing; onPress: () => void } & Place): React.JSX.Element {
  const width = useTokens().width;
  const near = distanceText(listing.distance_km, listing.city, place, unit ?? "mi");
  const miles = listing.mileage != null ? `${listing.mileage.toLocaleString()} ${listing.distance_unit}` : "";
  return (
    <Card
      title={listing.title}
      price={money(listing.asking_price, listing.currency)}
      where={near ?? cityRegion(listing.city, listing.state, listing.country)}
      facts={[cap(listing.transmission), miles].filter(Boolean).join(", ")}
      photos={sizedPhotos(listing.images, width)}
      full={fullPhotos(listing.images)}
      target={{ sale_listing: listing.id }}
      badge={listing.status === "under_offer" ? "under_offer" : null}
      onOpen={onPress}
    />
  );
}

/** Grey blocks shaped like a card, shown while the list loads. */
export function CardSkeleton(): React.JSX.Element {
  const styles = useStyles();
  return (
    <View style={styles.card} accessibilityLabel="Loading cars">
      <View style={styles.skelPhoto} />
      <View style={[styles.skelLine, { width: "70%" }]} />
      <View style={[styles.skelLine, { width: "45%" }]} />
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  card: { gap: t.px(0.12) },
  text: { gap: t.px(0.12) },
  heart: {
    position: "absolute",
    top: t.spacing.sm,
    right: t.spacing.sm,
    width: t.px(2.4),
    height: t.px(2.4),
    borderRadius: t.radius.md,
    backgroundColor: palette.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  row: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "baseline", columnGap: t.spacing.md, marginTop: t.spacing.xs },
  title: { ...t.typography.h3, color: palette.text, flexShrink: 1 },
  price: { ...t.typography.price, color: palette.text },
  unit: { ...t.typography.small, color: palette.textMuted },
  meta: { ...t.typography.small, color: palette.textMuted },
  skelPhoto: { width: "100%", aspectRatio: 1.5, backgroundColor: palette.surfaceAlt, borderRadius: t.radius.sm },
  skelLine: { height: t.px(0.9), backgroundColor: palette.surfaceAlt, borderRadius: t.radius.sm, marginTop: t.spacing.sm },
}));
