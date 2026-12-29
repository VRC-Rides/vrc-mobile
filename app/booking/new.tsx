import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Text } from "react-native";
import { TradeBlockGate } from "@/components/TradeBlock";

import { cars, checkout, errorMessage, type Availability, type Checkout, type FreeWindow, type Quote, type Vehicle } from "@/api/vrc";
import { useAuth } from "@/auth/AuthContext";
import { BottomBar } from "@/components/Chrome";
import { DateRangeFields } from "@/components/DateRangeFields";
import { ErrorState } from "@/components/ErrorState";
import { Field } from "@/components/Field";
import { GuestChoice } from "@/components/GuestChoice";
import { PriceLines } from "@/components/PriceLines";
import { Screen } from "@/components/Screen";
import { TimeFields } from "@/components/TimeFields";
import { UnavailableOptions } from "@/components/UnavailableOptions";
import { ErrorText, Loading, Notice, Title, useUi } from "@/components/UI";
import { useForm } from "@/hooks/useForm";
import { useLoad } from "@/hooks/useLoad";
import { POLICY_TEXT, addDays, dayLabel, holdLine, isoDay, localityText, money, zoneName } from "@/lib/format";
import { useStepBack } from "@/lib/stepBack";
import { busyKeys, DAY_RULE, DEFAULT_HOURS, notPast, nowIn, takenDays, timeLabel, timeSlots, tripTaken } from "@/lib/times";
import { makeStyles, palette } from "@/theme/tokens";

const useStyles = makeStyles((t) => ({
  barTotal: { ...t.typography.priceLarge, color: palette.text },
  barSub: { ...t.typography.small, color: palette.textMuted },
}));

/** The dates and full price step. No account is needed: a logged-out renter chooses guest, log in or sign up. */
function BookingDatesScreenInner(): React.JSX.Element {
  const ui = useUi();
  const styles = useStyles();
  const router = useRouter();
  const { user } = useAuth();
  const params = useLocalSearchParams<{ vehicle: string; start?: string; end?: string; startTime?: string; endTime?: string; package?: string }>();
  const { data: car, loading, error, reload } = useLoad<Vehicle>(() => cars.get(params.vehicle), [params.vehicle]);

  const today = isoDay(new Date());
  const [start, setStart] = useState(params.start || addDays(today, 7));
  const [end, setEnd] = useState(params.end || addDays(today, 9));
  // The quote is kept with the dates it was made for, so a quote for other dates is never shown.
  const [fetched, setFetched] = useState<{ key: string; quote: Quote } | null>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const form = useForm({ start_date: "dates", end_date: "dates" });
  const [choosing, setChoosing] = useState(false);
  const [pickTime, setPickTime] = useState(params.startTime ?? "");
  const [returnTime, setReturnTime] = useState(params.endTime ?? "");
  const [avail, setAvail] = useState<Availability | null>(null);
  const [options, setOptions] = useState<{ key: string; co: Checkout } | null>(null);
  const hours = car?.pickup_hours ?? avail?.pickup_hours ?? DEFAULT_HOURS;
  // A pickup time that has already passed today (in the car's zone) is replaced by the first one still ahead.
  const ahead = notPast(timeSlots(hours), start, nowIn(car?.timezone));
  const wanted = pickTime || hours.start;
  const startTime = ahead.length && !ahead.includes(wanted) ? (ahead[0] ?? wanted) : wanted;
  const endTime = returnTime || hours.start;
  const datesKey = `${start}|${end}|${startTime}|${endTime}`;
  useStepBack(() => {
    if (!choosing) return false;
    setChoosing(false);
    return true;
  });
  const quote = fetched && fetched.key === datesKey ? fetched.quote : null;

  useEffect(() => {
    if (!car || end <= start) {
      setFetched(null);
      return;
    }
    let alive = true;
    setQuoteError(null);
    cars
      .quote({ vehicle: car.id, start_date: start, end_date: end, start_time: startTime, end_time: endTime })
      .then((q) => alive && setFetched({ key: datesKey, quote: q }))
      .catch((err) => {
        if (!alive) return;
        setFetched(null);
        setQuoteError(errorMessage(err));
      });
    return () => {
      alive = false;
    };
  }, [car, start, end, startTime, endTime, datesKey]);

  // The car's busy days and hours. A failed lookup only means every day and time is offered, and the server still checks.
  useEffect(() => {
    if (!car) return;
    let alive = true;
    Promise.resolve()
      .then(() => cars.availability(car.id, today, addDays(today, 179)))
      .then((a) => alive && a && Array.isArray(a.busy) && setAvail(a))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [car, today]);

  const clash = !!avail && end >= start && tripTaken(start, startTime, end, endTime, busyKeys(avail.busy));
  const taken = clash || (!!quoteError && !!car);
  // When the time is taken, ask the checkout for the closest free dates and for other cars free then.
  useEffect(() => {
    if (!car || !taken || end < start) return;
    let alive = true;
    Promise.resolve()
      .then(() => checkout.get({ vehicle: car.id, start_date: start, end_date: end, start_time: startTime, end_time: endTime }))
      .then((co) => alive && setOptions({ key: datesKey, co }))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [car, taken, start, end, startTime, endTime, datesKey]);
  const unavailable = options && options.key === datesKey && options.co.available === false ? options.co : null;

  function takeWindow(w: FreeWindow): void {
    setStart(w.start_date);
    setEnd(w.end_date);
    setPickTime(w.start_time);
    setReturnTime(w.end_time);
    form.clear("dates");
  }

  const checkoutPath = car
    ? `/booking/checkout?vehicle=${car.id}&start=${start}&end=${end}&startTime=${startTime}&endTime=${endTime}${params.package ? `&package=${params.package}` : ""}`
    : "";

  function book(): void {
    if (!car) return;
    if (clash || unavailable) {
      form.check({ dates: "This car is taken at that time. Choose other dates or times." });
      return;
    }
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
      setChoosing(true);
      return;
    }
    router.push(checkoutPath as never);
  }

  const updating = !quote && !quoteError && !!car && end > start;

  if (loading && !car) return <Loading />;
  if (error || !car) return <ErrorState message={error ?? "Car not found."} onRetry={reload} />;

  const title = `${car.year} ${car.make} ${car.model}`.trim() || car.name;
  if (choosing && quote) {
    return (
      <Screen scroll>
        <GuestChoice
          title={title}
          dates={`${dayLabel(start)}, ${timeLabel(startTime)} to ${dayLabel(end)}, ${timeLabel(endTime)}`}
          total={money(quote.total, quote.currency)}
          checkoutPath={checkoutPath}
          onBack={() => setChoosing(false)}
        />
      </Screen>
    );
  }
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
          disabled={updating}
        />
      }
    >
      <Title>{title}</Title>
      <Text style={ui.muted}>
        {localityText(car)}. Pickup and return between {timeLabel(hours.start)} and {timeLabel(hours.end)}, the car&apos;s local time ({zoneName(car.timezone)}).
      </Text>
      <Field form={form} name="dates">
        <DateRangeFields
          start={start}
          end={end}
          carId={car.id}
          busyDays={avail ? takenDays(avail.days) : undefined}
          onChange={(s, e) => {
            setStart(s);
            setEnd(e > s ? e : addDays(s, Math.max(car.min_days, 1)));
            form.clear("dates");
          }}
        />
      </Field>
      <TimeFields
        startDay={start}
        endDay={end}
        startTime={startTime}
        endTime={endTime}
        hours={hours}
        busy={avail?.busy}
        timezone={car.timezone}
        onChange={(s, e) => {
          setPickTime(s);
          setReturnTime(e);
          form.clear("dates");
        }}
      />
      {unavailable ? (
        <UnavailableOptions
          message={unavailable.problems.join(" ")}
          nearest={unavailable.nearest}
          alternatives={unavailable.alternatives}
          onWindow={takeWindow}
          onCar={(c) =>
            router.push({ pathname: "/vehicle/[id]", params: { id: String(c.id), start, end, startTime, endTime } })
          }
        />
      ) : null}
      {quote ? (
        <>
          <PriceLines q={quote} />
          <Text style={ui.muted}>{quote.day_rule_text ?? DAY_RULE}</Text>
        </>
      ) : null}
      <ErrorText message={quoteError} />
      <Notice>{car.instant_book ? holdLine(true) : `The owner reviews requests within 24 hours. ${holdLine(false)}`}</Notice>
      <ErrorText message={form.formError} />
      <Text style={ui.muted}>{quote?.late_pickup_text || POLICY_TEXT[car.cancellation_policy]}</Text>
    </Screen>
  );
}

/** Admins and suspended members do not rent, list, offer or sell. */
export default function BookingDatesScreen(): React.JSX.Element {
  return (
    <TradeBlockGate>
      <BookingDatesScreenInner />
    </TradeBlockGate>
  );
}
