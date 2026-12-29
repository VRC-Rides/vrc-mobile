import { useStripe } from "@stripe/stripe-react-native";
import { useEffect, useRef, useState } from "react";
import { Text, View } from "react-native";

import { bookings, errorMessage, payments, type Booking, type Payment } from "@/api/vrc";
import { Button } from "@/components/Button";
import { Card, ErrorText, Loading, Notice, useUi } from "@/components/UI";
import { clock, holdLine } from "@/lib/format";
import { resolveStripeKey } from "@/lib/stripeKey";
import { makeStyles } from "@/theme/tokens";

/** Seconds left until an ISO time (never below 0), re-read every second. */
export function useSecondsLeft(until: string | null | undefined): number | null {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!until) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [until]);
  if (!until) return null;
  return Math.max(0, Math.round((new Date(until).getTime() - now) / 1000));
}

/**
 * The card step. The card is held, not charged: details go straight to Stripe, and the server moves the
 * booking to "held". On the QA site (provider_data.test_mode) there is no Stripe, only Pay (test) and Decline (test).
 * `tripToken` is a guest's private link; a signed-in renter passes none.
 */
export function CardStep({
  booking,
  tripToken,
  onDone,
}: {
  booking: Booking;
  tripToken?: string;
  onDone: (b: Booking) => void;
}): React.JSX.Element {
  const ui = useUi();
  const styles = useStyles();
  const { initPaymentSheet, presentPaymentSheet } = useStripe();
  // A new card gets a new attempt, so it gets a new payment; a double tap reuses the same Idempotency-Key.
  const [attempt, setAttempt] = useState(0);
  const [payment, setPayment] = useState<Payment | null>(null);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const working = useRef(false);
  const left = useSecondsLeft(booking.expires_at);
  const timedOut = left !== null && left <= 0;
  const noKey = !!payment && !payment.provider_data?.test_mode && !resolveStripeKey();

  useEffect(() => {
    if (timedOut) return;
    let alive = true;
    setReady(false);
    setPayment(null);
    void (async () => {
      try {
        const p = await payments.create(booking.id, `pay-${booking.id}-${attempt}`, tripToken);
        if (!alive) return;
        setPayment(p);
        if (p.provider_data?.test_mode) {
          setReady(true);
          return;
        }
        // Without a key the Stripe sheet crashes the app when it opens, so do not start it.
        if (!resolveStripeKey()) return;
        const secret = p.provider_data?.client_secret;
        if (!secret) throw new Error("Payment could not be started. Please try again.");
        const { error: initError } = await initPaymentSheet({
          merchantDisplayName: "VRC Rides",
          paymentIntentClientSecret: secret,
          allowsDelayedPaymentMethods: false,
          returnURL: "vrcrides://booking/payment",
        });
        if (initError) throw new Error(initError.message);
        if (alive) setReady(true);
      } catch (err) {
        if (alive) setError(errorMessage(err, "Could not start payment."));
      }
    })();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [booking.id, attempt, tripToken, timedOut]);

  /** The server decides: sync the payment, then wait briefly for the booking to leave "awaiting payment". */
  async function finish(p: Payment): Promise<void> {
    setConfirming(true);
    await payments.status(p.id, tripToken).catch(() => null);
    let latest: Booking = booking;
    for (let i = 0; i < 10; i += 1) {
      const b = await bookings.get(booking.id, tripToken).catch(() => null);
      if (b) latest = b;
      if (b && b.status !== "awaiting_payment" && b.status !== "created") break;
      await new Promise((r) => setTimeout(r, 1500));
    }
    onDone(latest);
  }

  /** Runs one card action at a time; a second tap while one runs does nothing. */
  async function once(fn: () => Promise<void>): Promise<void> {
    if (working.current) return;
    working.current = true;
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (err) {
      setError(errorMessage(err, "The card step failed. Please try again."));
    } finally {
      working.current = false;
      setBusy(false);
    }
  }

  const declined = (): void => {
    setError("Your card was declined, so nothing was charged. Your dates are kept while the time lasts: try another card.");
    setAttempt((a) => a + 1);
  };

  const pay = (): Promise<void> =>
    once(async () => {
      if (!payment) return;
      const { error: sheetError } = await presentPaymentSheet();
      if (sheetError) {
        if (sheetError.code === "Canceled") setError("Payment canceled. You can try again.");
        else {
          setError(`${sheetError.message} Try another card.`);
          setAttempt((a) => a + 1);
        }
        return;
      }
      await finish(payment);
    });

  const testPay = (outcome: "success" | "decline"): Promise<void> =>
    once(async () => {
      if (!payment) return;
      const result = await payments.testPay(payment.id, outcome, tripToken);
      if (outcome === "decline" || result.status === "failed") return declined();
      await finish(payment);
    });

  if (confirming) return <Loading label="Confirming your booking…" />;
  if (timedOut) {
    return (
      <Notice tone="danger">
        The time to give your card ran out, and the dates were released. Go back and choose your dates again.
      </Notice>
    );
  }
  const testMode = !!payment?.provider_data?.test_mode;
  return (
    <Card>
      {left !== null ? <Text style={ui.muted}>Time left to give your card: {clock(left)}</Text> : null}
      <Text style={ui.body}>{holdLine(booking.instant_book, booking.hold_text)}</Text>
      {booking.late_pickup_text ? <Text style={ui.body} testID="late-pickup">{booking.late_pickup_text}</Text> : null}
      <ErrorText message={error} />
      {testMode ? (
        <View style={styles.test}>
          <Text style={ui.h3}>Test payment, no real money</Text>
          <Button label="Pay (test)" onPress={() => testPay("success")} loading={busy} disabled={!ready} />
          <Button label="Decline (test)" variant="secondary" onPress={() => testPay("decline")} disabled={!ready || busy} />
        </View>
      ) : noKey ? (
        <Notice>Payments are not set up in this version of the app.</Notice>
      ) : (
        <Button label="Pay securely" onPress={pay} disabled={!ready} loading={busy || (!ready && !error)} />
      )}
      <Text style={ui.muted}>Payments are processed by Stripe. VRC Rides never sees your card number.</Text>
    </Card>
  );
}

const useStyles = makeStyles((t) => ({ test: { gap: t.spacing.sm } }));
