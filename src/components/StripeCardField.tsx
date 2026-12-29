import { CardField, useStripe } from "@stripe/stripe-react-native";
import { useState } from "react";
import { View } from "react-native";

import { errorMessage } from "@/api/vrc";
import { Button } from "@/components/Button";
import { ErrorText } from "@/components/UI";
import { makeStyles, palette } from "@/theme/tokens";

const useStyles = makeStyles((t) => ({
  box: { gap: t.spacing.sm },
  card: { height: t.px(3.5), width: "100%" },
}));

/** A real card typed into Stripe's own field; only the payment method id comes back to the app. */
export default function StripeCard({ busy, onMethod }: { busy: boolean; onMethod: (id: string) => void }): React.JSX.Element {
  const styles = useStyles();
  const { createPaymentMethod } = useStripe();
  const [complete, setComplete] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [working, setWorking] = useState(false);
  return (
    <View style={styles.box}>
      <CardField
        postalCodeEnabled={false}
        style={styles.card}
        cardStyle={{ backgroundColor: palette.surface, textColor: palette.text }}
        onCardChange={(c) => setComplete(!!c.complete)}
      />
      <ErrorText message={error} />
      <Button
        label="Use this card"
        loading={busy || working}
        disabled={!complete}
        onPress={async () => {
          setWorking(true);
          setError(null);
          try {
            const res = await createPaymentMethod({ paymentMethodType: "Card" });
            if (res.paymentMethod) onMethod(res.paymentMethod.id);
            else setError(res.error?.message ?? "The card was not accepted.");
          } catch (err) {
            setError(errorMessage(err, "The card was not accepted."));
          } finally {
            setWorking(false);
          }
        }}
      />
    </View>
  );
}
