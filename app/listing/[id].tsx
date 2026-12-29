import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Pressable, Text, useWindowDimensions, View } from "react-native";

import { inbox, market, type Offer, type SaleListing } from "@/api/vrc";
import { Button } from "@/components/Button";
import { useAuth } from "@/auth/AuthContext";
import { BottomBar, StackHeader } from "@/components/Chrome";
import { TradeBlockNotice } from "@/components/TradeBlock";
import { useTradeBlock } from "@/lib/tradeBlock";
import { DetailShell, DetailSkeleton } from "@/components/DetailShell";
import { ErrorState } from "@/components/ErrorState";
import { Badge, ErrorText, Notice } from "@/components/UI";
import { useAction, useLoad } from "@/hooks/useLoad";
import { useSaved } from "@/hooks/useSaved";
import { money, reviewsLine } from "@/lib/format";
import { fullPhotos, sizedPhotos } from "@/lib/photos";
import { makeStyles, palette, useTokens } from "@/theme/tokens";

/** Car for sale. VRC Rides only connects buyer and seller: no payment or escrow in the app. */
const TITLE_LABEL: Record<string, string> = {
  clean: "Clean",
  rebuilt: "Rebuilt or restored",
  salvage: "Salvage",
  bonded: "Bonded",
  none: "No title (bill of sale)",
  other: "Other",
};

const useStyles = makeStyles((t) => ({
  title: { ...t.typography.h1, color: palette.text },
  price: { ...t.typography.priceLarge, color: palette.text, marginTop: t.spacing.xs },
  priceUnit: { ...t.typography.body, color: palette.textMuted },
  soft: { ...t.typography.body, color: palette.textMuted },
  facts: {
    flexDirection: "row",
    flexWrap: "wrap",
    columnGap: t.px(0.8),
    rowGap: t.px(0.8),
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: palette.border,
    paddingVertical: t.px(0.9),
    marginVertical: t.px(1),
  },
  fact: { flexGrow: 1, flexBasis: t.px(6) },
  // At large text a label like "Transmission" is wider than the column, so each fact takes the full line.
  factBig: { flexBasis: "100%" },
  factLabel: { ...t.typography.small, color: palette.textMuted },
  factValue: { ...t.typography.bodyStrong, color: palette.text },
  body: { ...t.typography.body, color: palette.text },
  gap: { gap: t.px(1), marginTop: t.px(1) },
  item: { flexDirection: "row", alignItems: "center", gap: t.spacing.md, paddingVertical: t.px(1), borderTopWidth: 1, borderTopColor: palette.border },
  last: { borderBottomWidth: 1, borderBottomColor: palette.border },
  itemBody: { flex: 1, gap: t.px(0.1) },
  itemTitle: { ...t.typography.h3, color: palette.text },
  itemSub: { ...t.typography.small, color: palette.textMuted },
  barPrice: { ...t.typography.priceLarge, color: palette.text },
  barSub: { ...t.typography.small, color: palette.textMuted },
}));

function Fact({ label, value }: { label: string; value: string }): React.JSX.Element {
  const styles = useStyles();
  return (
    <View style={[styles.fact, useWindowDimensions().fontScale > 1.4 ? styles.factBig : null]}>
      <Text style={styles.factLabel}>{label}</Text>
      <Text style={styles.factValue}>{value}</Text>
    </View>
  );
}

export default function ListingScreen(): React.JSX.Element {
  const styles = useStyles();
  const t = useTokens();
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const { data: listing, loading, error, reload } = useLoad<SaleListing>(() => market.get(id), [id]);
  const fav = useSaved({ sale_listing: Number(id) });
  const block = useTradeBlock();
  const action = useAction();
  // The buyer's open offer on this car, if any, so the page shows it instead of "Make an offer".
  const { data: offers, reload: reloadOffers } = useLoad<Offer[]>(async () => {
    if (!user) return [];
    try {
      return await market.listingOffers(Number(id));
    } catch {
      return [];
    }
  }, [id, user?.id]);
  const myOffer = listing && !listing.is_seller ? (offers ?? []).find((o) => o.status === "pending") ?? null : null;

  async function ask(): Promise<void> {
    if (!listing) return;
    if (!user) {
      router.push({ pathname: "/(auth)/login", params: { next: `/listing/${listing.id}` } });
      return;
    }
    const convo = await action.run(() => inbox.start({ sale_listing: listing.id }));
    if (convo) router.push({ pathname: "/messages/[id]", params: { id: String(convo.id) } });
  }

  if (loading && !listing) return <DetailSkeleton />;
  if (error || !listing) {
    return (
      <View style={{ flex: 1, backgroundColor: palette.bg }}>
        <StackHeader title="For sale" canGoBack />
        <ErrorState message={error ?? "Listing not found."} onRetry={reload} />
      </View>
    );
  }

  const open = listing.status === "active";
  const photos = sizedPhotos(listing.images, t.width);
  const gearbox = listing.transmission ? listing.transmission.charAt(0).toUpperCase() + listing.transmission.slice(1) : "";
  const titleStatus = TITLE_LABEL[listing.title_status] ?? (listing.title_status.replace(/_/g, " ") || "Not given");

  return (
    <DetailShell
      photos={photos}
      full={fullPhotos(listing.images)}
      label={listing.title}
      saved={fav.saved}
      onToggleSave={fav.toggle}
      saveMessage={fav.message}
      priceText={money(listing.asking_price, listing.currency)}
      footer={
        block && !listing.is_seller ? (
          <TradeBlockNotice block={block} />
        ) : (
        <BottomBar
          lead={
            <>
              <Text style={styles.barPrice}>{money(listing.asking_price, listing.currency)}</Text>
              <Text style={styles.barSub}>{listing.negotiable ? "Open to offers" : "Fixed price"}</Text>
            </>
          }
          label={listing.is_seller ? "Manage listing" : myOffer ? "See my offers" : "Make an offer"}
          disabled={!listing.is_seller && !myOffer && !open}
          onPress={() =>
            listing.is_seller
              ? router.push({ pathname: "/sell/[id]", params: { id: String(listing.id) } })
              : myOffer
                ? router.push("/offers")
                : router.push({ pathname: "/offer/new", params: { listing: String(listing.id) } })
          }
        />
        )
      }
    >
      <Text style={styles.title} accessibilityRole="header">
        {listing.title}
      </Text>
      <Text style={styles.soft}>
        {listing.city}, {listing.state}
      </Text>
      <Text style={styles.price}>{money(listing.asking_price, listing.currency)}</Text>
      {!open ? (
        <View style={{ marginTop: t.spacing.sm }}>
          <Badge status={listing.status} />
        </View>
      ) : null}

      <View style={styles.facts}>
        {listing.mileage ? <Fact label="Mileage" value={`${listing.mileage.toLocaleString()} ${listing.distance_unit}`} /> : null}
        {gearbox ? <Fact label="Transmission" value={gearbox} /> : null}
        <Fact label="Title" value={titleStatus} />
        <Fact label="VIN" value={listing.vin_masked || "Not given"} />
      </View>

      {listing.description ? <Text style={styles.body}>{listing.description}</Text> : null}

      <View style={styles.gap}>
        {listing.condition_report ? (
          <View>
            <Text style={styles.itemTitle}>Condition</Text>
            <Text style={styles.body}>{listing.condition_report}</Text>
          </View>
        ) : null}
        {listing.service_history ? (
          <View>
            <Text style={styles.itemTitle}>Service history</Text>
            <Text style={styles.body}>{listing.service_history}</Text>
          </View>
        ) : null}
      </View>

      <View style={[styles.item, { marginTop: t.px(1) }]}>
        <View style={styles.itemBody}>
          <Text style={styles.itemTitle}>{listing.seller.first_name}</Text>
          <Text style={styles.itemSub}>
            {listing.seller.verified ? "Seller, identity verified" : "Seller"}
            {listing.seller.rating ? `, ${reviewsLine(listing.seller.rating, listing.seller.review_count)}` : ""}
          </Text>
        </View>
      </View>

      {myOffer ? (
        <View style={styles.gap}>
          {myOffer.made_by === "seller" ? (
            <>
              <Text style={styles.body}>The seller countered: {money(myOffer.amount, myOffer.currency)}.</Text>
              <Button label="Answer" onPress={() => router.push("/offers")} />
            </>
          ) : (
            <>
              <Text style={styles.body}>Your offer of {money(myOffer.amount, myOffer.currency)} is waiting for the seller.</Text>
              <Button
                label="Withdraw"
                variant="secondary"
                loading={action.busy}
                onPress={async () => {
                  if (await action.run(() => market.respond(myOffer.id, "withdraw"))) await reloadOffers();
                }}
              />
            </>
          )}
        </View>
      ) : null}
      {!listing.is_seller ? (
        <Pressable onPress={ask} style={[styles.item, styles.last]} accessibilityRole="button">
          <View style={styles.itemBody}>
            <Text style={styles.itemTitle}>Ask a question</Text>
            <Text style={styles.itemSub}>{myOffer ? "Questions? Message the seller." : "Message the seller before you make an offer."}</Text>
          </View>
          <Ionicons name="chevron-forward-outline" size={t.iconSmall} color={palette.text} />
        </Pressable>
      ) : null}
      <ErrorText message={action.error} />

      <View style={styles.gap}>
        <Notice>
          VRC Rides introduces buyers and sellers. Payment, inspection and title transfer happen directly between you. Never send
          money before seeing the car and its title.
        </Notice>
        {listing.is_seller ? (
          <>
            <Notice tone="warning">This is your listing.</Notice>
            <Button
              label="Manage listing and offers"
              onPress={() => router.push({ pathname: "/sell/[id]", params: { id: String(listing.id) } })}
            />
          </>
        ) : null}
        {!listing.is_seller && !open ? <Notice>This car isn&apos;t taking offers right now.</Notice> : null}
      </View>
    </DetailShell>
  );
}
