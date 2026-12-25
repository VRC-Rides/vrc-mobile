import { useRouter } from "expo-router";
import { useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";

import { market, rows, type Offer, type OwnerSaleListing } from "@/api/vrc";
import { Button } from "@/components/Button";
import { ErrorState } from "@/components/ErrorState";
import { TextField } from "@/components/TextField";
import { Badge, Card, Empty, ErrorText, Loading, Notice, Segmented, ui } from "@/components/UI";
import { useAction, useLoad } from "@/hooks/useLoad";
import { localDate, money } from "@/lib/format";
import { fonts, palette, spacing } from "@/theme/tokens";

type Side = "buying" | "selling";

function OfferCard({ o, onChange }: { o: Offer; onChange: () => void }): JSX.Element {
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
          <View style={ui.row}>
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

/** Offers I made (buying), my sale listings and the offers on them (selling). */
export default function MarketScreen(): JSX.Element {
  const router = useRouter();
  const [side, setSide] = useState<Side>("buying");
  const { data, loading, error, reload } = useLoad<{ offers: Offer[]; listings: OwnerSaleListing[] }>(
    async () => {
      if (side === "buying") return { offers: rows(await market.myOffers("buyer")), listings: [] };
      const [offers, listings] = await Promise.all([market.myOffers("seller"), market.mine()]);
      return { offers: rows(offers), listings };
    },
    [side],
  );

  if (error && !data) return <ErrorState message={error} onRetry={reload} />;

  return (
    <ScrollView
      style={styles.page}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={loading && !!data} onRefresh={reload} />}
    >
      <Segmented<Side>
        options={[
          { value: "buying", label: "Buying" },
          { value: "selling", label: "Selling" },
        ]}
        value={side}
        onChange={setSide}
      />
      {loading && !data ? <Loading /> : null}
      {side === "selling" && data ? (
        <>
          <Text style={ui.h3}>My listings</Text>
          {data.listings.length ? (
            <Button label="Sell another car" variant="ghost" onPress={() => router.push("/sell/new")} />
          ) : null}
          {data.listings.length ? (
            data.listings.map((l) => (
              <Card key={l.id}>
                <View style={styles.between}>
                  <Text style={[ui.h3, styles.flex]}>{l.title}</Text>
                  <Badge status={l.status} />
                </View>
                <Text style={ui.muted}>
                  {money(l.asking_price, l.currency)} · {l.open_offer_count} open offer{l.open_offer_count === 1 ? "" : "s"}
                </Text>
                <Button label="Edit listing" variant="ghost" onPress={() => router.push({ pathname: "/sell/[id]", params: { id: String(l.id) } })} />
              </Card>
            ))
          ) : (
            <Empty
              title="You're not selling a car yet"
              body="Create a sale listing with photos, title status and your asking price. No listing fee."
              action={<Button label="Sell a car" onPress={() => router.push("/sell/new")} />}
            />
          )}
          <Text style={ui.h3}>Offers received</Text>
        </>
      ) : null}
      {data && data.offers.length
        ? data.offers.map((o) => <OfferCard key={o.id} o={o} onChange={reload} />)
        : data && !loading ? (
            <Empty
              title={side === "buying" ? "No offers yet" : "No offers received yet"}
              action={
                side === "buying" ? (
                  <Button label="Browse cars for sale" onPress={() => router.push({ pathname: "/(tabs)/explore", params: { mode: "buy" } })} />
                ) : undefined
              }
            />
          ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { backgroundColor: palette.bg },
  content: { padding: spacing.md, gap: spacing.md },
  between: { flexDirection: "row", gap: spacing.sm, alignItems: "flex-start" },
  flex: { flex: 1 },
});
