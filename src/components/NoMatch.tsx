import { Text, View } from "react-native";

import type { SaleListing, SearchSummary, Vehicle } from "@/api/vrc";
import { Button } from "@/components/Button";
import { CarCard, ListingCard } from "@/components/Cards";
import { defaultRadiusKm, dropLabel, formatRadius, removeKeys, type Filters } from "@/lib/filters";
import { makeStyles, palette } from "@/theme/tokens";

const plural = (n: number): string => `${n} ${n === 1 ? "car" : "cars"}`;

/** What to show when nothing matches. Always a way forward: nearest cars, the other side (rent or buy), or the filter to remove. */
export function NoMatch({ summary, filters, onFilters, onOpen }: {
  summary: SearchSummary;
  filters: Filters;
  onFilters: (f: Filters) => void;
  onOpen: (item: Vehicle | SaleListing) => void;
}): React.JSX.Element {
  const styles = useStyles();
  const help = summary.help;
  const unit = summary.unit ?? "mi";
  const place = summary.place;
  const nearest = help?.nearest ?? [];
  const other = help?.other_mode ?? null;
  const drops = (help?.drop ?? []).filter((d) => d.count > 0 && d.filter !== "where").slice(0, 3);
  const word = filters.mode === "buy" ? "for sale" : "for rent";
  const term = summary.q_label || summary.terms[0];

  let headline: string;
  if (nearest.length && place) {
    const radius = formatRadius(Number(filters.radius) || defaultRadiusKm(unit), unit);
    const name = place.label || place.city;
    headline =
      place.kind === "state" ? `No cars in ${name}. Nearest cars:` : `No cars within ${radius} of ${name}. Nearest cars:`;
  } else if (nearest.length) {
    headline = "No cars match. Nearest cars:";
  } else if (term) {
    headline = `No ${term} ${word}`;
  } else {
    headline = `No cars ${word} match`;
  }
  if (!nearest.length && other) {
    headline += `, but ${other.count} ${other.mode === "rent" ? "for rent" : "for sale"}`;
  }

  const options = (
    <>
      {other ? (
        <Button
          variant="secondary"
          label={`See ${plural(other.count)} ${other.mode === "rent" ? "for rent" : "for sale"}`}
          onPress={() => onFilters({ ...filters, mode: other.mode })}
        />
      ) : null}
      {drops.map((d) => (
        <View key={d.filter} style={styles.drop}>
          <Text style={styles.body}>
            Remove the {dropLabel(d.filter, filters)} filter to see {plural(d.count)}.
          </Text>
          <Button variant="secondary" label={`Remove ${dropLabel(d.filter, filters)}`} onPress={() => onFilters(removeKeys(filters, d.keys))} />
        </View>
      ))}
    </>
  );
  const title = (
    <Text style={styles.headline} accessibilityRole="header">
      {headline}
    </Text>
  );

  return (
    <View style={styles.wrap}>
      {nearest.length ? (
        <>
          {options}
          {title}
        </>
      ) : (
        <>
          {title}
          {options}
        </>
      )}
      {nearest.map((item) => (
        <View key={`${filters.mode}-${item.id}`} style={styles.item}>
          {filters.mode === "rent" ? (
            <CarCard car={item as Vehicle} place={place} unit={unit} onPress={() => onOpen(item)} />
          ) : (
            <ListingCard listing={item as SaleListing} place={place} unit={unit} onPress={() => onOpen(item)} />
          )}
        </View>
      ))}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  wrap: { gap: t.spacing.md },
  headline: { ...t.typography.h2, color: palette.text },
  body: { ...t.typography.body, color: palette.text },
  drop: { gap: t.spacing.sm },
  item: { marginTop: t.spacing.sm },
}));
