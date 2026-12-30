import { useRouter } from "expo-router";
import { useState } from "react";
import { Alert, Image, Pressable, Text, View } from "react-native";

import { market, type Offer } from "@/api/vrc";
import { Button } from "@/components/Button";
import { TextField } from "@/components/TextField";
import { Badge, Card, ErrorText, Notice, useUi } from "@/components/UI";
import { useForm } from "@/hooks/useForm";
import { useAction, useLoad } from "@/hooks/useLoad";
import { cleanAmount, currencyPrefix, exampleAmount, validAmount } from "@/lib/amount";
import { deadlineText, money } from "@/lib/format";
import { photoFor } from "@/lib/photos";
import { fonts, makeStyles, palette } from "@/theme/tokens";

const useStyles = makeStyles((t) => ({
  between: { flexDirection: "row", gap: t.spacing.sm, alignItems: "flex-start" },
  head: { flexDirection: "row", gap: t.spacing.sm, alignItems: "center", flex: 1 },
  photo: { width: t.px(5), height: t.px(3.75), borderRadius: t.radius.md, backgroundColor: palette.border },
  flex: { flex: 1 },
  counter: { flexDirection: "row", gap: t.spacing.sm, alignItems: "flex-end" },
}));

/** Countered offers that have a live counter-offer are folded into it; the rest stay as they are. */
export function foldOffers(list: Offer[]): { offer: Offer; replaced?: Offer }[] {
  const byParent = new Map<number, Offer>();
  for (const o of list) if (o.parent && o.status !== "countered") byParent.set(o.parent, o);
  const folded = new Set(list.filter((o) => o.status === "countered" && byParent.has(o.id)).map((o) => o.id));
  return list.filter((o) => !folded.has(o.id)).map((o) => ({ offer: o, replaced: list.find((p) => folded.has(p.id) && byParent.get(p.id) === o) }));
}

/** What accepting means, said before it happens. */
export function acceptNote(o: Pick<Offer, "viewer_party">): string {
  return o.viewer_party === "seller"
    ? "Accepting shares your contact details with the buyer and theirs with you, and closes the other offers on this car. This cannot be undone."
    : "Accepting shares your contact details with the seller and theirs with you. This cannot be undone.";
}

/** One offer, with the actions that apply to the viewer (accept, counter, decline, withdraw). */
export function OfferCard({ o, onChange, replaced }: { o: Offer; onChange: () => void; replaced?: Offer }): React.JSX.Element {
  const ui = useUi();
  const styles = useStyles();
  const router = useRouter();
  // The offer does not carry a photo or the asking price, so the listing is fetched; none of it is required.
  const { data: listing } = useLoad<{ photo: string | null; asking: string | null }>(async () => {
    try {
      const l = await market.get(o.listing);
      const first = l.images?.[0];
      return { photo: first ? photoFor(first, 80) : null, asking: l.asking_price ?? null };
    } catch {
      return { photo: null, asking: null };
    }
  }, [o.listing]);
  const photo = listing?.photo;
  const asking = o.asking_price ?? listing?.asking ?? null;
  const [counter, setCounter] = useState("");
  const form = useForm();
  const action = useAction(form);
  const act = async (fn: () => Promise<unknown>) => {
    if (await action.run(fn)) onChange();
  };
  const sendCounter = (): void => {
    const amount = cleanAmount(counter);
    if (!validAmount(counter)) {
      form.check({ counter: `Enter an amount in ${o.currency === "CAD" ? "Canadian " : ""}dollars, like 14200.` });
      return;
    }
    form.check({});
    Alert.alert("Send this counter-offer?", `${money(amount, o.currency)} for ${o.listing_title}. The other side answers by the offer deadline.`, [
      { text: "Not yet", style: "cancel" },
      { text: "Send counter-offer", onPress: () => void act(() => market.counter(o.id, amount, "")) },
    ]);
  };
  const confirmDecline = (): void =>
    Alert.alert("Decline this offer?", `${money(o.amount, o.currency)} for ${o.listing_title}. The offer is closed and this cannot be undone.`, [
      { text: "Not yet", style: "cancel" },
      { text: "Decline offer", style: "destructive", onPress: () => void act(() => market.respond(o.id, "decline")) },
    ]);
  const confirmAccept = (): void =>
    Alert.alert("Accept this offer?", `${money(o.amount, o.currency)} for ${o.listing_title}. ${acceptNote(o)}`, [
      { text: "Not yet", style: "cancel" },
      { text: "Accept offer", onPress: () => void act(() => market.respond(o.id, "accept")) },
    ]);
  const mineToWithdraw = o.status === "pending" && o.made_by === o.viewer_party;
  // A pending offer is either waiting on the viewer or on the other side; say which.
  const other = o.viewer_party === "seller" ? "buyer" : "seller";
  const turnLabel = o.status !== "pending" ? undefined : mineToWithdraw ? `Waiting for ${other}` : "Your answer";
  return (
    <Card>
      <View style={styles.between}>
        <Pressable
          style={styles.head}
          accessibilityRole="link"
          accessibilityLabel={o.listing_title}
          onPress={() => router.push({ pathname: "/listing/[id]", params: { id: String(o.listing) } })}
        >
          {photo ? <Image source={{ uri: photo }} style={styles.photo} testID="offer-photo" accessibilityIgnoresInvertColors /> : null}
          <Text style={[ui.h3, styles.flex]}>{o.listing_title}</Text>
        </Pressable>
        <Badge status={o.status} label={turnLabel} />
      </View>
      <Text style={ui.body}>
        {o.made_by === "buyer" ? (o.viewer_party === "buyer" ? "Your offer" : `Offer from ${o.buyer_name}`) : "Seller's counter-offer"}:{" "}
        <Text style={{ fontFamily: fonts.bold }}>{money(o.amount, o.currency)}</Text>
      </Text>
      {asking ? <Text style={ui.muted}>{`Asking ${money(asking, o.currency)}`}</Text> : null}
      {o.status === "cancelled" && o.closed_reason ? (
        <Notice tone="warning">{o.viewer_party === "buyer" ? `The seller reopened the listing: ${o.closed_reason}` : `You reopened the listing: ${o.closed_reason}`}</Notice>
      ) : null}
      {o.message ? <Text style={ui.muted}>“{o.message}”</Text> : null}
      {o.status === "pending" ? <Text style={ui.muted}>Answer by {deadlineText(o.expires_at, o.timezone, o.expires_text)}</Text> : null}
      {o.contacts ? (
        <Notice tone="success">
          Offer accepted. Contact {o.viewer_party === "buyer" ? "the seller" : "the buyer"}:{" "}
          {o.viewer_party === "buyer"
            ? `${o.contacts.seller.name}, ${o.contacts.seller.email} ${o.contacts.seller.phone}`
            : `${o.contacts.buyer.name}, ${o.contacts.buyer.email} ${o.contacts.buyer.phone}`}
        </Notice>
      ) : null}
      {o.can_respond ? (
        <>
          <Button label="Accept" loading={action.busy} onPress={confirmAccept} />
          <View style={styles.counter}>
            <View style={styles.flex}>
              <TextField
                form={form}
                name="counter"
                label="Counter-offer"
                prefix={currencyPrefix(o.currency)}
                placeholder={exampleAmount(o.amount)}
                value={counter}
                onChangeText={setCounter}
                keyboardType="decimal-pad"
              />
            </View>
            <Button label="Counter" variant="secondary" onPress={sendCounter} />
          </View>
          <Text style={ui.muted}>{o.currency === "CAD" ? "In Canadian dollars." : "In US dollars."}</Text>
          <Button label="Decline" variant="ghost" onPress={confirmDecline} />
        </>
      ) : null}
      {mineToWithdraw ? (
        <Button label={o.made_by === "seller" ? "Withdraw counter-offer" : "Withdraw offer"} variant="ghost" onPress={() => act(() => market.respond(o.id, "withdraw"))} />
      ) : null}
      {replaced ? (
        <View>
          <Text style={ui.muted}>{`Earlier offer: ${money(replaced.amount, replaced.currency)}`}</Text>
          <Text style={ui.muted}>Replaced by the counter-offer above</Text>
        </View>
      ) : null}
      <ErrorText message={form.formError ?? action.error} />
    </Card>
  );
}
