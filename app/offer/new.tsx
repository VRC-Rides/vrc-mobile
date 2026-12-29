import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { Text } from "react-native";
import { TradeBlockGate } from "@/components/TradeBlock";

import { market, type SaleListing } from "@/api/vrc";
import { useAuth } from "@/auth/AuthContext";
import { Button } from "@/components/Button";
import { BottomBar } from "@/components/Chrome";
import { ErrorState } from "@/components/ErrorState";
import { Screen } from "@/components/Screen";
import { TextField } from "@/components/TextField";
import { ErrorText, Loading, Notice, Title, useUi } from "@/components/UI";
import { useForm } from "@/hooks/useForm";
import { useAction, useLoad } from "@/hooks/useLoad";
import { cleanAmount, currencyPrefix, exampleAmount, validAmount } from "@/lib/amount";
import { money } from "@/lib/format";
import { makeStyles, palette } from "@/theme/tokens";

const useStyles = makeStyles((t) => ({
  barPrice: { ...t.typography.priceLarge, color: palette.text },
  barSub: { ...t.typography.small, color: palette.textMuted },
}));

/** The offer step: amount and message. Logging in is asked only when the offer is sent. */
function OfferScreenInner(): React.JSX.Element {
  const ui = useUi();
  const styles = useStyles();
  const router = useRouter();
  const { user } = useAuth();
  const { listing: listingId, amount: amountParam } = useLocalSearchParams<{ listing: string; amount?: string }>();
  const { data: listing, loading, error, reload } = useLoad<SaleListing>(() => market.get(listingId), [listingId]);
  const [amount, setAmount] = useState(amountParam ?? "");
  const [message, setMessage] = useState("");
  const [sent, setSent] = useState(false);
  const form = useForm();
  const action = useAction(form);

  async function send(): Promise<void> {
    if (!listing) return;
    if (listing.negotiable && !validAmount(amount)) {
      form.check({
        amount: `Enter your offer in ${listing.currency === "CAD" ? "Canadian " : ""}dollars, like ${listing.asking_price}.`,
      });
      return;
    }
    if (!user) {
      router.push({
        pathname: "/(auth)/login",
        params: { next: `/offer/new?listing=${listing.id}${listing.negotiable && amount ? `&amount=${encodeURIComponent(cleanAmount(amount))}` : ""}` },
      });
      return;
    }
    const ok = await action.run(() => market.makeOffer(listing.id, listing.negotiable ? cleanAmount(amount) : listing.asking_price, message.trim()));
    if (ok) setSent(true);
  }

  if (loading && !listing) return <Loading />;
  if (error || !listing) return <ErrorState message={error ?? "Listing not found."} onRetry={reload} />;

  if (sent) {
    return (
      <Screen scroll>
        <Title>{listing.title}</Title>
        <Notice tone="success">Offer sent. You will see the seller&apos;s answer under Account, Buying.</Notice>
        <Button label="Back to the car" onPress={() => router.back()} />
      </Screen>
    );
  }

  return (
    <Screen
      scroll
      footer={
        <BottomBar
          lead={
            <>
              <Text style={styles.barPrice}>{money(listing.asking_price, listing.currency)}</Text>
              <Text style={styles.barSub}>{listing.negotiable ? "Asking price, open to offers" : "Asking price, fixed"}</Text>
            </>
          }
          label={listing.negotiable ? "Send offer" : `Offer the asking price, ${money(listing.asking_price, listing.currency)}`}
          onPress={send}
          loading={action.busy}
          disabled={!listing}
        />
      }
    >
      <Title>{listing.title}</Title>
      <Text style={ui.muted}>
        {listing.city}, {listing.state}
      </Text>
      {listing.negotiable ? (
        <TextField
          form={form}
          name="amount"
          label={`Your offer (${listing.currency})`}
          value={amount}
          onChangeText={setAmount}
          keyboardType="decimal-pad"
          prefix={currencyPrefix(listing.currency)}
          placeholder={exampleAmount(listing.asking_price, 0.95)}
          helper={`Asking price ${money(listing.asking_price, listing.currency)}.`}
        />
      ) : (
        <Text style={ui.body}>This seller takes the asking price only. Your offer will be {money(listing.asking_price, listing.currency)}.</Text>
      )}
      <TextField form={form} name="message" label="Message (optional)" value={message} onChangeText={setMessage} multiline />
      <ErrorText message={form.formError ?? action.error} />
      <Text style={ui.muted}>
        VRC Rides introduces buyers and sellers. Payment, inspection and title transfer happen directly between you.
      </Text>
    </Screen>
  );
}

/** Admins and suspended members do not rent, list, offer or sell. */
export default function OfferScreen(): React.JSX.Element {
  return (
    <TradeBlockGate>
      <OfferScreenInner />
    </TradeBlockGate>
  );
}
