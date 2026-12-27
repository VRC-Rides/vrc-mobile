import { useStripe } from "@stripe/stripe-react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Text } from "react-native";

import { bookings, errorMessage, payments, type Booking } from "@/api/vrc";
import { Button } from "@/components/Button";
import { ErrorState } from "@/components/ErrorState";
import { PriceLines } from "@/components/PriceLines";
import { Screen } from "@/components/Screen";
import { Card, ErrorText, Loading, Notice, useUi } from "@/components/UI";
import { localDate, POLICY_TEXT } from "@/lib/format";
import { resolveStripeKey } from "@/lib/stripeKey";
import { makeStyles } from "@/theme/tokens";

/**
 * Checkout with the Stripe Payment Sheet. Card details go straight to Stripe.
 * The booking is confirmed by the server (webhook or status check), never by the app.
 */
export default function PaymentScreen(): React.JSX.Element {
  const ui = useUi();
  const styles = useStyles();
  const router = useRouter();
  const { bookingId } = useLocalSearchParams<{ bookingId?: string }>();
  const { initPaymentSheet, presentPaymentSheet } = useStripe();
  const [booking, setBooking] = useState<Booking | null>(null);
  const [ready, setReady] = useState(false);
  const [paying, setPaying] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fatal, setFatal] = useState<string | null>(null);

  useEffect(() => {
    if (!bookingId) {
      setFatal("No booking selected.");
      return;
    }
    let alive = true;
    void (async () => {
      try {
        const b = await bookings.get(bookingId);
        if (!alive) return;
        setBooking(b);
        if (!b.can_pay) return;
        // Without a key the Stripe sheet crashes the app when it opens, so do not start it.
        if (!resolveStripeKey()) return;
        const p = await payments.create(b.id, `pay-${b.id}`);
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
  }, [bookingId, initPaymentSheet]);

  async function pay(): Promise<void> {
    if (!booking) return;
    setPaying(true);
    setError(null);
    const { error: sheetError } = await presentPaymentSheet();
    setPaying(false);
    if (sheetError) {
      setError(sheetError.code === "Canceled" ? "Payment canceled. You can try again." : sheetError.message);
      return;
    }
    // Wait briefly for the server to confirm, then show the trip.
    setConfirming(true);
    for (let i = 0; i < 10; i += 1) {
      const b = await bookings.get(booking.id).catch(() => null);
      if (b && b.status !== "awaiting_payment" && b.status !== "created") break;
      await new Promise((r) => setTimeout(r, 1500));
    }
    router.replace({ pathname: "/booking/[id]", params: { id: String(booking.id) } });
  }

  if (fatal) return <ErrorState message={fatal} onRetry={() => router.back()} />;
  if (!booking) return error ? <ErrorState message={error} onRetry={() => router.back()} /> : <Loading label="Preparing secure payment…" />;
  if (confirming) return <Loading label="Confirming your booking…" />;

  return (
    <Screen scroll>
      <Text style={ui.muted}>
        {booking.vehicle_name}, {localDate(booking.start_at, booking.timezone)} to {localDate(booking.end_at, booking.timezone)}
      </Text>
      <Card>
        <PriceLines
          q={{
            currency: booking.currency,
            days: booking.days,
            subtotal: booking.subtotal,
            addon_amount: booking.addon_amount,
            service_fee: booking.service_fee,
            tax: booking.tax_amount,
            total: booking.total_amount,
            deposit: booking.deposit_amount,
          }}
        />
        <Text style={ui.muted}>{POLICY_TEXT[booking.cancellation_policy]}</Text>
      </Card>
      {!booking.can_pay ? (
        <Notice>This booking doesn&apos;t need payment right now.</Notice>
      ) : !resolveStripeKey() ? (
        <Notice>Payments are not set up in this version of the app.</Notice>
      ) : (
        <>
          <ErrorText message={error} />
          <Button label="Pay securely" onPress={pay} disabled={!ready} loading={paying || (!ready && !error)} />
        </>
      )}
      <Text style={[ui.muted, styles.note]}>Payments are processed by Stripe. VRC Rides never sees your card number.</Text>
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({ note: { marginTop: t.spacing.sm } }));
