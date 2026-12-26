import { useState } from "react";
import { Text, View } from "react-native";

import { market, type Offer } from "@/api/vrc";
import { Button } from "@/components/Button";
import { TextField } from "@/components/TextField";
import { Badge, Card, ErrorText, Notice, useUi } from "@/components/UI";
import { useAction } from "@/hooks/useLoad";
import { localDate, money } from "@/lib/format";
import { fonts, makeStyles } from "@/theme/tokens";

const useStyles = makeStyles((t) => ({
  between: { flexDirection: "row", gap: t.spacing.sm, alignItems: "flex-start" },
  flex: { flex: 1 },
  counter: { flexDirection: "row", gap: t.spacing.sm, alignItems: "flex-end" },
}));

/** One offer, with the actions that apply to the viewer (accept, counter, decline, withdraw). */
export function OfferCard({ o, onChange }: { o: Offer; onChange: () => void }): JSX.Element {
  const ui = useUi();
  const styles = useStyles();
  const [counter, setCounter] = useState("");
  const action = useAction();
  const act = async (fn: () => Promise<unknown>) => {
    if (await action.run(fn)) onChange();
  };
  const mineToWithdraw = o.status === "pending" && o.made_by === o.viewer_party;
  return (
    <Card>
      <View style={styles.between}>
        <Text style={[ui.h3, styles.flex]}>{o.listing_title}</Text>
        <Badge status={o.status} />
      </View>
      <Text style={ui.body}>
        {o.made_by === "buyer" ? (o.viewer_party === "buyer" ? "Your offer" : `Offer from ${o.buyer_name}`) : "Seller's counter-offer"}:{" "}
        <Text style={{ fontFamily: fonts.bold }}>{money(o.amount, o.currency)}</Text>
      </Text>
      {o.message ? <Text style={ui.muted}>“{o.message}”</Text> : null}
      {o.status === "pending" ? <Text style={ui.muted}>Expires {localDate(o.expires_at, undefined, true)}</Text> : null}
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
          <Button label="Accept" loading={action.busy} onPress={() => act(() => market.respond(o.id, "accept"))} />
          <View style={styles.counter}>
            <View style={styles.flex}>
              <TextField label="Counter-offer" value={counter} onChangeText={setCounter} keyboardType="decimal-pad" />
            </View>
            <Button label="Counter" variant="secondary" onPress={() => act(() => market.counter(o.id, counter, ""))} />
          </View>
          <Button label="Decline" variant="ghost" onPress={() => act(() => market.respond(o.id, "decline"))} />
        </>
      ) : null}
      {mineToWithdraw ? (
        <Button label="Withdraw offer" variant="ghost" onPress={() => act(() => market.respond(o.id, "withdraw"))} />
      ) : null}
      <ErrorText message={action.error} />
    </Card>
  );
}
