import { Image, Text, View } from "react-native";

import { mediaUrl, type OwnerVehicle } from "@/api/vrc";
import { Notice, useUi } from "@/components/UI";
import { money, seatsLabel } from "@/lib/format";
import { makeStyles, palette } from "@/theme/tokens";

const useStyles = makeStyles((t) => ({
  wrap: { gap: t.spacing.sm },
  cover: { width: "100%", aspectRatio: 3 / 2, backgroundColor: palette.surfaceAlt, borderRadius: t.radius.md },
}));

/** What renters will see first on the public car page: cover photo, name, place, price and description. */
export function CarPreview({ car }: { car: OwnerVehicle }): React.JSX.Element {
  const ui = useUi();
  const styles = useStyles();
  const cover = car.images?.[0];
  const uri = mediaUrl(cover?.url);
  const missing = (car.checklist ?? []).filter((c) => !c.done);
  const facts = [car.transmission ? car.transmission[0]?.toUpperCase() + car.transmission.slice(1) : "", seatsLabel(car.seats), car.mileage != null ? `${car.mileage.toLocaleString("en-US")} ${car.distance_unit ?? "mi"}` : ""].filter(Boolean);
  return (
    <View style={styles.wrap}>
      <Notice>{car.is_listed ? "This is how renters see your car now." : "This is how renters will see your car once it is live."}</Notice>
      {uri ? <Image source={{ uri }} style={styles.cover} resizeMode="cover" accessibilityLabel="Cover photo" /> : <View style={styles.cover} />}
      <Text style={ui.h3}>
        {car.year} {car.make} {car.model}
      </Text>
      <Text style={ui.muted}>{[car.city, car.state].filter(Boolean).join(", ")}</Text>
      {facts.length ? <Text style={ui.muted}>{facts.join(", ")}</Text> : null}
      <Text style={ui.body}>{car.daily_rate ? `${money(car.daily_rate, car.currency)} a day` : "No price yet"}</Text>
      {car.description ? <Text style={ui.body}>{car.description}</Text> : <Text style={ui.muted}>No description yet.</Text>}
      {missing.length ? <Text style={ui.muted}>Still missing: {missing.map((c) => c.todo ?? c.label).join("; ")}.</Text> : null}
    </View>
  );
}
