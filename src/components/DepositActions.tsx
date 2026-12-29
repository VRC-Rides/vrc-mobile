import { lazy, Suspense, useState } from "react";
import { Text, View } from "react-native";

import { bookings, type Booking } from "@/api/vrc";
import { Button } from "@/components/Button";
import { ErrorText, Loading, Notice, useUi } from "@/components/UI";
import { useAction } from "@/hooks/useLoad";
import { resolveStripeKey } from "@/lib/stripeKey";
import { makeStyles } from "@/theme/tokens";

// Stripe's card field loads only when a real card is asked for (never on test sites or in tests).
const StripeCard = lazy(() => import("@/components/StripeCardField"));

const useStyles = makeStyles((t) => ({
  box: { gap: t.spacing.sm },
}));

/**
 * The deposit text itself is shown with the booking. This adds what a person can do about it: the renter gives
 * another card after a failed hold; the owner is told not to hand over the car without a hold.
 */
export function DepositActions({ b, onDone }: { b: Booking; onDone: () => void }): React.JSX.Element | null {
  const ui = useUi();
  const styles = useStyles();
  const { busy, error, run } = useAction();
  const [adding, setAdding] = useState(false);
  const [declined, setDeclined] = useState(false);
  if (b.viewer_role === "renter" && b.deposit_state === "failed" && b.status === "confirmed") {
    const send = (body: Parameters<typeof bookings.depositCard>[1]): void => {
      void run(async () => {
        const res = await bookings.depositCard(b.id, body);
        // A card the bank refuses leaves the box open for another try.
        setDeclined(res?.deposit_status === "failed");
        setAdding(res?.deposit_status === "failed");
        onDone();
        return true;
      });
    };
    return (
      <View style={styles.box} testID="deposit-card-fix">
        {!adding ? (
          <Button label="Add another card" onPress={() => setAdding(true)} />
        ) : b.test_payments ? (
          <View style={styles.box}>
            <Text style={ui.h3}>Test card, no real money</Text>
            {declined ? <Text style={ui.muted}>That card was declined. Try another.</Text> : null}
            <Button label="Hold deposit (test)" loading={busy} onPress={() => send({ test_outcome: "approve" })} />
            <Button label="Decline (test)" variant="secondary" disabled={busy} onPress={() => send({ test_outcome: "decline" })} />
          </View>
        ) : resolveStripeKey() ? (
          <Suspense fallback={<Loading />}>
            <StripeCard busy={busy} onMethod={(id) => send({ payment_method_id: id })} />
          </Suspense>
        ) : (
          <Notice>Payments are not set up in this version of the app.</Notice>
        )}
        <ErrorText message={error} />
      </View>
    );
  }
  if ((b.viewer_role === "owner" || b.viewer_role === "admin") && b.deposit_missing_at_pickup) {
    return (
      <Notice tone="warning">
        <Text testID="deposit-missing">Do not hand over the car yet.</Text>
        {"\n"}The deposit is not held on the renter's card. The trip cannot start without it. If it is not in place, you can cancel without penalty.
      </Notice>
    );
  }
  return null;
}
