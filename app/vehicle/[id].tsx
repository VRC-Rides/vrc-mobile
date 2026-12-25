import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Image, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";

import { bookings, cars, errorMessage, mediaUrl, type Quote, type Vehicle } from "@/api/vrc";
import { useAuth } from "@/auth/AuthContext";
import { Button } from "@/components/Button";
import { DateField } from "@/components/DateField";
import { ErrorState } from "@/components/ErrorState";
import { PriceLines } from "@/components/PriceLines";
import { Screen } from "@/components/Screen";
import { TextField } from "@/components/TextField";
import { Card, ErrorText, Line, Loading, Notice, Title, ui } from "@/components/UI";
import { useAction, useLoad } from "@/hooks/useLoad";
import { ERA_LABEL, POLICY_TEXT, addDays, isoDay, money } from "@/lib/format";
import { palette, radius, spacing } from "@/theme/tokens";

export default function VehicleScreen(): JSX.Element {
  const { width: winWidth } = useWindowDimensions();
  const photoW = Math.min(winWidth - spacing.md * 2, 640);
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const { data: car, loading, error, reload } = useLoad<Vehicle>(() => cars.get(id), [id]);

  const today = isoDay(new Date());
  const [start, setStart] = useState(addDays(today, 7));
  const [end, setEnd] = useState(addDays(today, 9));
  const [message, setMessage] = useState("");
  const [quote, setQuote] = useState<Quote | null>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const action = useAction();

  useEffect(() => {
    if (!car || end <= start) {
      setQuote(null);
      return;
    }
    let alive = true;
    setQuoteError(null);
    cars
      .quote({ vehicle: car.id, start_date: start, end_date: end })
      .then((q) => alive && setQuote(q))
      .catch((err) => {
        if (!alive) return;
        setQuote(null);
        setQuoteError(errorMessage(err));
      });
    return () => {
      alive = false;
    };
  }, [car, start, end]);

  async function book(): Promise<void> {
    if (!car) return;
    if (!user) {
      router.push("/(auth)/login");
      return;
    }
    const booking = await action.run(() =>
      bookings.create({ vehicle: car.id, start_date: start, end_date: end, message: message.trim() || undefined }),
    );
    if (!booking) return;
    if (booking.can_pay) {
      router.replace({ pathname: "/booking/payment", params: { bookingId: String(booking.id) } });
    } else {
      router.replace({ pathname: "/booking/[id]", params: { id: String(booking.id) } });
    }
  }

  if (loading && !car) return <Loading />;
  if (error || !car) return <ErrorState message={error ?? "Car not found."} onRetry={reload} />;

  const title = `${car.year} ${car.make} ${car.model}`.trim() || car.name;
  return (
    <Screen scroll>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.gallery} contentContainerStyle={{ paddingHorizontal: spacing.md }} snapToInterval={photoW + spacing.sm} decelerationRate="fast">
        {car.images.length ? (
          car.images.map((img, i) => (
            <Image
              key={img.id}
              source={{ uri: mediaUrl(img.url ?? img.image) ?? undefined }}
              style={[styles.photo, { width: photoW }]}
              accessibilityLabel={`${title}, photo ${i + 1} of ${car.images.length}`}
            />
          ))
        ) : (
          <View style={[styles.photo, styles.noPhoto, { width: photoW }]}>
            <Text style={ui.muted}>No photos yet</Text>
          </View>
        )}
      </ScrollView>

      <Title>{title}</Title>
      <Text style={ui.muted}>
        {car.city}, {car.state}. {ERA_LABEL[car.era] ?? car.era}.
      </Text>
      {car.description ? <Text style={ui.body}>{car.description}</Text> : null}

      <Card>
        <Line label="Daily rate" value={car.daily_rate ? money(car.daily_rate, car.currency) : "On request"} />
        {car.weekend_rate ? <Line label="Weekend days" value={money(car.weekend_rate, car.currency)} /> : null}
        <Line label="Minimum days" value={String(car.min_days)} />
        {car.mileage != null ? <Line label="Odometer" value={`${car.mileage.toLocaleString()} ${car.distance_unit}`} /> : null}
        {car.daily_distance_limit ? (
          <Line label="Included per day" value={`${car.daily_distance_limit} ${car.distance_unit}`} />
        ) : null}
        <Line label="Driver" value={car.drive_mode === "chauffeur_only" ? "With the owner's driver" : "Self drive"} />
        <Line label="Minimum renter age" value={String(car.min_renter_age)} />
        <Line label="Seats" value={String(car.seats)} />
      </Card>

      {car.owner ? (
        <Card>
          <Text style={ui.h3}>Owner: {car.owner.name}</Text>
          <Text style={ui.muted}>
            {car.owner.approved ? "Verified owner" : "Verification pending"}
            {car.owner.rating ? `, ${car.owner.rating.toFixed(1)} from ${car.owner.review_count} reviews` : ""}
          </Text>
        </Card>
      ) : null}

      {car.for_sale_listing_id ? (
        <Button
          label="This car is also for sale"
          variant="ghost"
          onPress={() => router.push({ pathname: "/listing/[id]", params: { id: String(car.for_sale_listing_id) } })}
        />
      ) : null}

      <Card booking>
        <Text style={ui.h3}>Book this car</Text>
        <Text style={ui.body}>Dates are in the car&apos;s local time ({car.timezone}).</Text>
        <DateField label="Pickup" value={start} onChange={(v) => {
          setStart(v);
          if (end <= v) setEnd(addDays(v, Math.max(car.min_days, 1)));
        }} minimumDate={new Date()} />
        <DateField label="Return" value={end} onChange={setEnd} minimumDate={new Date(`${addDays(start, 1)}T00:00:00`)} />
        {quote ? <PriceLines q={quote} /> : null}
        <ErrorText message={quoteError} />
        {!car.instant_book ? (
          <>
            <Notice>The owner reviews requests within 24 hours. You pay only after they accept.</Notice>
            <TextField label="Message to the owner (optional)" value={message} onChangeText={setMessage} multiline />
          </>
        ) : null}
        <ErrorText message={action.error} />
        <Button
          label={!user ? "Log in to book" : car.instant_book ? "Book now" : "Request to book"}
          onPress={book}
          loading={action.busy}
          disabled={!!user && !quote}
        />
        <Text style={ui.body}>{POLICY_TEXT[car.cancellation_policy]}</Text>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  gallery: { marginHorizontal: -spacing.md },
  photo: { aspectRatio: 4 / 3, backgroundColor: palette.surfaceAlt, borderRadius: radius.sm, marginRight: spacing.sm },
  noPhoto: { alignItems: "center", justifyContent: "center" },
});
