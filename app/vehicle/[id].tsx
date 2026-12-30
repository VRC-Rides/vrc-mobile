import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, Text, useWindowDimensions, View } from "react-native";

import { cars, checkout, type Checkout, type FreeWindow, type Vehicle } from "@/api/vrc";
import { AreaMap } from "@/components/AreaMap";
import { BottomBar, StackHeader } from "@/components/Chrome";
import { TradeBlockNotice } from "@/components/TradeBlock";
import { useTradeBlock } from "@/lib/tradeBlock";
import { DetailShell, DetailSkeleton } from "@/components/DetailShell";
import { ErrorState } from "@/components/ErrorState";
import { UnavailableOptions } from "@/components/UnavailableOptions";
import { useLoad } from "@/hooks/useLoad";
import { useSaved } from "@/hooks/useSaved";
import { POLICY_TEXT, carDistance, distanceFromYou, holdLine, localityText, money, reviewsLine, zoneName } from "@/lib/format";
import { loadMyPlace } from "@/lib/myPlace";
import { DAY_RULE, DEFAULT_HOURS, timeLabel } from "@/lib/times";
import { fullPhotos, sizedPhotos } from "@/lib/photos";
import { makeStyles, palette, useTokens } from "@/theme/tokens";

const useStyles = makeStyles((t) => ({
  title: { ...t.typography.h1, color: palette.text },
  price: { ...t.typography.priceLarge, color: palette.text, marginTop: t.spacing.xs },
  priceUnit: { ...t.typography.body, color: palette.textMuted },
  soft: { ...t.typography.body, color: palette.textMuted },
  facts: {
    flexDirection: "row",
    flexWrap: "wrap",
    columnGap: t.px(0.8),
    rowGap: t.px(0.8),
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: palette.border,
    paddingVertical: t.px(0.9),
    marginVertical: t.px(1),
  },
  fact: { flexGrow: 1, flexBasis: t.px(6) },
  // At large text a label like "Transmission" is wider than the column, so each fact takes the full line.
  factBig: { flexBasis: "100%" },
  factLabel: { ...t.typography.small, color: palette.textMuted },
  factValue: { ...t.typography.bodyStrong, color: palette.text },
  body: { ...t.typography.body, color: palette.text },
  item: { flexDirection: "row", alignItems: "center", gap: t.spacing.md, paddingVertical: t.px(1), borderTopWidth: 1, borderTopColor: palette.border },
  itemBody: { flex: 1, gap: t.px(0.1) },
  itemTitle: { ...t.typography.h3, color: palette.text },
  itemSub: { ...t.typography.small, color: palette.textMuted },
  rules: { gap: t.spacing.sm, paddingBottom: t.px(1) },
  rule: { ...t.typography.small, color: palette.text },
  barPrice: { ...t.typography.priceLarge, color: palette.text },
  barUnit: { ...t.typography.body, color: palette.textMuted },
  barSub: { ...t.typography.small, color: palette.textMuted },
  last: { borderBottomWidth: 1, borderBottomColor: palette.border },
}));

function Fact({ label, value }: { label: string; value: string }): React.JSX.Element {
  const styles = useStyles();
  return (
    <View style={[styles.fact, useWindowDimensions().fontScale > 1.4 ? styles.factBig : null]}>
      <Text style={styles.factLabel}>{label}</Text>
      <Text style={styles.factValue}>{value}</Text>
    </View>
  );
}

function cap(s: string): string {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : "";
}

export default function VehicleScreen(): React.JSX.Element {
  const styles = useStyles();
  const t = useTokens();
  const { id, start, end, startTime, endTime } = useLocalSearchParams<{ id: string; start?: string; end?: string; startTime?: string; endTime?: string }>();
  const router = useRouter();
  const { data: car, loading, error, reload } = useLoad<Vehicle>(async () => cars.get(id, (await loadMyPlace()) || undefined), [id]);
  const fav = useSaved({ vehicle: Number(id) });
  const block = useTradeBlock();
  // With dates chosen, ask whether they are free; if not, the closest free dates and other cars free then are shown here.
  const dated = !!(start && end);
  const { data: co } = useLoad<Checkout | null>(
    () => (dated ? checkout.get({ vehicle: id, start_date: start!, end_date: end!, start_time: startTime || undefined, end_time: endTime || undefined }).catch(() => null) : Promise.resolve(null)),
    [id, start, end, startTime, endTime],
  );
  const taken = !!co && co.available === false;
  const chosen = { start, end, startTime, endTime };
  const [rulesOpen, setRulesOpen] = useState(false);

  if (loading && !car) return <DetailSkeleton />;
  if (error || !car) {
    return (
      <View style={{ flex: 1, backgroundColor: palette.bg }}>
        <StackHeader title="Car" canGoBack />
        <ErrorState message={error ?? "Car not found."} onRetry={reload} />
      </View>
    );
  }

  const title = `${car.year} ${car.make} ${car.model}`.trim() || car.name;
  const photos = sizedPhotos(car.images, t.width);
  const deposit = Number(car.security_deposit) > 0 ? `${money(car.security_deposit, car.currency)} deposit held on your card. ` : "";
  const refundLine = POLICY_TEXT[car.cancellation_policy] ?? "";

  return (
    <DetailShell
      photos={photos}
      full={fullPhotos(car.images)}
      label={title}
      saved={fav.saved}
      onToggleSave={fav.toggle}
      saveMessage={fav.message}
      priceText={car.daily_rate ? `${money(car.daily_rate, car.currency)} a day` : undefined}
      footer={
        block ? (
          <TradeBlockNotice block={block} />
        ) : (
        <BottomBar
          lead={
            co && !taken ? (
              <>
                <Text style={styles.barPrice}>{money(co.quote.total, co.quote.currency)}</Text>
                <Text style={styles.barSub}>
                  {co.quote.days} {co.quote.days === 1 ? "day" : "days"} in total
                </Text>
              </>
            ) : (
              <>
                <Text style={styles.barPrice}>
                  {car.daily_rate ? money(car.daily_rate, car.currency) : "On request"}
                  {car.daily_rate ? <Text style={styles.barUnit}> a day</Text> : null}
                </Text>
                {car.weekend_rate ? <Text style={styles.barSub}>{money(car.weekend_rate, car.currency)} on weekends</Text> : null}
              </>
            )
          }
          label={co && !taken ? (car.instant_book ? "Book now" : "Request to book") : taken ? "Choose other dates" : "Choose dates"}
          onPress={() => router.push({ pathname: "/booking/new", params: { vehicle: String(car.id), ...(start && end ? { start, end, ...(startTime && endTime ? { startTime, endTime } : {}) } : {}) } })}
        />
        )
      }
    >
      <Text style={styles.title} accessibilityRole="header">
        {title}
      </Text>
      <Text style={styles.soft}>{localityText(car)}</Text>
      {distanceFromYou(car) ? <Text style={styles.soft}>{distanceFromYou(car)}</Text> : null}
      <Text style={styles.price}>
        {car.daily_rate ? money(car.daily_rate, car.currency) : "On request"}
        {car.daily_rate ? <Text style={styles.priceUnit}> a day</Text> : null}
      </Text>
      {car.daily_rate ? <Text style={styles.soft}>{DAY_RULE}</Text> : null}
      {taken && co ? (
        <UnavailableOptions
          message={co.problems.join(" ") || "This car is taken at that time."}
          nearest={co.nearest}
          alternatives={co.alternatives}
          onWindow={(w: FreeWindow) =>
            router.setParams({ start: w.start_date, end: w.end_date, startTime: w.start_time, endTime: w.end_time })
          }
          onCar={(c) => router.push({ pathname: "/vehicle/[id]", params: { id: String(c.id), ...chosen } })}
        />
      ) : null}

      <View style={styles.facts}>
        {car.transmission ? <Fact label="Transmission" value={cap(car.transmission)} /> : null}
        <Fact label="Seats" value={String(car.seats)} />
        {car.mileage != null ? <Fact label="Mileage" value={carDistance(car, car.mileage)} /> : null}
      </View>

      {car.description ? <Text style={styles.body}>{car.description}</Text> : null}

      {car.area ? <AreaMap area={car.area} address={car.public_address} /> : null}

      {car.owner ? (
        <View style={[styles.item, { marginTop: t.px(1) }]}>
          <View style={styles.itemBody}>
            <Text style={styles.itemTitle}>{car.owner.name}</Text>
            <Text style={styles.itemSub}>
              {car.owner.approved ? "Owner, identity verified" : "Owner, verification pending"}
              {car.owner.rating ? `, ${reviewsLine(car.owner.rating, car.owner.review_count)}` : ""}
            </Text>
          </View>
        </View>
      ) : null}

      <Pressable
        onPress={() => setRulesOpen((o) => !o)}
        style={[styles.item, rulesOpen ? null : styles.last]}
        accessibilityRole="button"
        accessibilityState={{ expanded: rulesOpen }}
      >
        <View style={styles.itemBody}>
          <Text style={styles.itemTitle}>Deposit and refunds</Text>
          <Text style={styles.itemSub}>
            {deposit}
            {refundLine}
          </Text>
        </View>
        <Ionicons name={rulesOpen ? "chevron-down-outline" : "chevron-forward-outline"} size={t.iconSmall} color={palette.text} />
      </Pressable>
      {rulesOpen ? (
        <View style={[styles.rules, styles.last]}>
          <Text style={styles.rule}>Minimum {car.min_days} {car.min_days === 1 ? "day" : "days"}.</Text>
          {car.daily_distance_limit ? (
            <Text style={styles.rule}>
              Included per day: {carDistance(car, car.daily_distance_limit)}.
            </Text>
          ) : null}
          <Text style={styles.rule}>
            {car.drive_mode === "chauffeur_only" ? "Comes with the owner's driver." : "Self-drive."} Renters must be {car.min_renter_age} or older.
          </Text>
          <Text style={styles.rule}>
            {car.instant_book ? holdLine(true) : `The owner reviews requests within 24 hours. ${holdLine(false)}`}
          </Text>
          <Text style={styles.rule}>
            Pickup and return between {timeLabel((car.pickup_hours ?? DEFAULT_HOURS).start)} and {timeLabel((car.pickup_hours ?? DEFAULT_HOURS).end)}, in the car&apos;s local time ({zoneName(car.timezone)}).
          </Text>
        </View>
      ) : null}

      {car.for_sale_listing_id ? (
        <Pressable
          onPress={() => router.push({ pathname: "/listing/[id]", params: { id: String(car.for_sale_listing_id) } })}
          style={[styles.item, styles.last, { borderTopWidth: 0 }]}
          accessibilityRole="button"
        >
          <View style={styles.itemBody}>
            <Text style={styles.itemTitle}>This car is also for sale</Text>
          </View>
          <Ionicons name="chevron-forward-outline" size={t.iconSmall} color={palette.text} />
        </Pressable>
      ) : null}
    </DetailShell>
  );
}
