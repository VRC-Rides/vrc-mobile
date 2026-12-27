import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Text } from "react-native";

import { bookings, cars, errorMessage, type Quote, type Vehicle } from "@/api/vrc";
import { useAuth } from "@/auth/AuthContext";
import { BottomBar } from "@/components/Chrome";
import { DateRangeFields } from "@/components/DateRangeFields";
import { ErrorState } from "@/components/ErrorState";
import { Field } from "@/components/Field";
import { PriceLines } from "@/components/PriceLines";
import { Screen } from "@/components/Screen";
import { TextField } from "@/components/TextField";
import { ErrorText, Loading, Notice, Title, useUi } from "@/components/UI";
import { useForm } from "@/hooks/useForm";
import { useAction, useLoad } from "@/hooks/useLoad";
import { POLICY_TEXT, addDays, isoDay, money, zoneName } from "@/lib/format";
import { makeStyles, palette } from "@/theme/tokens";

const useStyles = makeStyles((t) => ({
  barTotal: { ...t.typography.priceLarge, color: palette.text },
  barSub: { ...t.typography.small, color: palette.textMuted },
}));

/** The dates and full price step. Logging in is asked only when the renter sends the booking. */
export default function BookingDatesScreen(): React.JSX.Element {
  const ui = useUi();
  const styles = useStyles();
  const router = useRouter();
  const { user } = useAuth();
  const params = useLocalSearchParams<{ vehicle: string; start?: string; end?: string }>();
  const { data: car, loading, error, reload } = useLoad<Vehicle>(() => cars.get(params.vehicle), [params.vehicle]);

  const today = isoDay(new Date());
  const [start, setStart] = useState(params.start || addDays(today, 7));
  const [end, setEnd] = useState(params.end || addDays(today, 9));
  const [message, setMessage] = useState("");
  // The quote is kept with the dates it was made for, so a quote for other dates is never shown.
  const [fetched, setFetched] = useState<{ key: string; quote: Quote } | null>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const form = useForm({ start_date: "dates", end_date: "dates" });
  const action = useAction(form);
  const datesKey = `${start}|${end}`;
  const quote = fetched && fetched.key === datesKey ? fetched.quote : null;

  useEffect(() => {
    if (!car || end <= start) {
      setFetched(null);
      return;
    }
    let alive = true;
    setQuoteError(null);
    cars
      .quote({ vehicle: car.id, start_date: start, end_date: end })
      .then((q) => alive && setFetched({ key: datesKey, quote: q }))
      .catch((err) => {
        if (!alive) return;
        setFetched(null);
        setQuoteError(errorMessage(err));
      });
    return () => {
      alive = false;
    };
  }, [car, start, end, datesKey]);

  async function book(): Promise<void> {
    if (!car) return;
    if (!quote) {
      form.check({
        dates:
          end <= start
            ? "Choose a return date after the pickup date."
            : quoteError ?? "Pick the dates to see the price.",
      });
      return;
    }
    if (!user) {
      router.push({
        pathname: "/(auth)/login",
        params: { next: `/booking/new?vehicle=${car.id}&start=${start}&end=${end}` },
      });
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

  const updating = !quote && !quoteError && !!car && end > start;

  if (loading && !car) return <Loading />;
  if (error || !car) return <ErrorState message={error ?? "Car not found."} onRetry={reload} />;

  const title = `${car.year} ${car.make} ${car.model}`.trim() || car.name;
  return (
    <Screen
      scroll
      footer={
        <BottomBar
          lead={
            quote ? (
              <>
                <Text style={styles.barTotal}>{money(quote.total, quote.currency)}</Text>
                <Text style={styles.barSub}>
                  {quote.days} {quote.days === 1 ? "day" : "days"} in total
                </Text>
              </>
            ) : (
              <Text style={styles.barSub}>{updating ? "Updating price" : "Pick dates to see the price"}</Text>
            )
          }
          label={car.instant_book ? "Book now" : "Request to book"}
          onPress={book}
          loading={action.busy}
          disabled={updating}
        />
      }
    >
      <Title>{title}</Title>
      <Text style={ui.muted}>
        {car.city}, {car.state}. Pickup and return are at 10:00 AM, the car&apos;s local time ({zoneName(car.timezone)}).
      </Text>
      <Field form={form} name="dates">
        <DateRangeFields
          start={start}
          end={end}
          carId={car.id}
          onChange={(s, e) => {
            setStart(s);
            setEnd(e > s ? e : addDays(s, Math.max(car.min_days, 1)));
            form.clear("dates");
          }}
        />
      </Field>
      {quote ? <PriceLines q={quote} /> : null}
      <ErrorText message={quoteError} />
      {!car.instant_book ? (
        <>
          <Notice>The owner reviews requests within 24 hours. You pay only after they accept.</Notice>
          <TextField form={form} name="message" label="Message to the owner (optional)" value={message} onChangeText={setMessage} multiline />
        </>
      ) : null}
      <ErrorText message={form.formError ?? action.error} />
      <Text style={ui.muted}>{POLICY_TEXT[car.cancellation_policy]}</Text>
    </Screen>
  );
}
