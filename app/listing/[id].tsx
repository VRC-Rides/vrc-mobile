import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { Image, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";

import { inbox, market, mediaUrl, type SaleListing } from "@/api/vrc";
import { useAuth } from "@/auth/AuthContext";
import { Button } from "@/components/Button";
import { ErrorState } from "@/components/ErrorState";
import { Screen } from "@/components/Screen";
import { TextField } from "@/components/TextField";
import { Badge, Card, ErrorText, Line, Loading, Notice, Title, ui } from "@/components/UI";
import { useAction, useLoad } from "@/hooks/useLoad";
import { ERA_LABEL, money } from "@/lib/format";
import { palette, radius, spacing } from "@/theme/tokens";

/** Car for sale. VRC Rides only connects buyer and seller: no payment or escrow in the app. */
const TITLE_LABEL: Record<string, string> = {
  clean: "Clean",
  rebuilt: "Rebuilt / restored",
  salvage: "Salvage",
  bonded: "Bonded",
  none: "No title (bill of sale)",
  other: "Other",
};

export default function ListingScreen(): JSX.Element {
  const { width: winWidth } = useWindowDimensions();
  const photoW = Math.min(winWidth - spacing.md * 2, 640);
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const { data: listing, loading, error, reload } = useLoad<SaleListing>(() => market.get(id), [id]);
  const [amount, setAmount] = useState("");
  const [message, setMessage] = useState("");
  const [sent, setSent] = useState(false);
  const action = useAction();

  async function offer(): Promise<void> {
    if (!listing) return;
    if (!user) return router.push("/(auth)/login");
    const ok = await action.run(() => market.makeOffer(listing.id, amount || listing.asking_price, message.trim()));
    if (ok) setSent(true);
  }

  async function messageSeller(): Promise<void> {
    if (!listing) return;
    if (!user) return router.push("/(auth)/login");
    const convo = await action.run(() => inbox.start({ sale_listing: listing.id }));
    if (convo) router.push({ pathname: "/messages/[id]", params: { id: String(convo.id) } });
  }

  if (loading && !listing) return <Loading />;
  if (error || !listing) return <ErrorState message={error ?? "Listing not found."} onRetry={reload} />;

  const open = listing.status === "active";
  return (
    <Screen scroll>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.gallery} contentContainerStyle={{ paddingHorizontal: spacing.md }} snapToInterval={photoW + spacing.sm} decelerationRate="fast">
        {listing.images.map((img, i) => (
          <Image
            key={img.id}
            source={{ uri: mediaUrl(img.url) ?? undefined }}
            style={[styles.photo, { width: photoW }]}
            accessibilityLabel={`${listing.title}, photo ${i + 1} of ${listing.images.length}`}
          />
        ))}
      </ScrollView>
      <Title>{listing.title}</Title>
      <Text style={ui.muted}>
        {listing.city}, {listing.state}. {ERA_LABEL[listing.era] ?? listing.era}
      </Text>
      <View style={ui.row}>
        <Text style={ui.h3}>{money(listing.asking_price, listing.currency)}</Text>
        {listing.negotiable ? <Text style={ui.muted}>Open to offers</Text> : <Text style={ui.muted}>Fixed price</Text>}
        {!open ? <Badge status={listing.status} /> : null}
      </View>
      {listing.description ? <Text style={ui.body}>{listing.description}</Text> : null}

      <Card>
        <Line label="Year" value={String(listing.year)} />
        <Line label="Make" value={listing.make} />
        <Line label="Model" value={[listing.model, listing.trim].filter(Boolean).join(" ")} />
        {listing.mileage ? (
          <Line label="Mileage" value={`${listing.mileage.toLocaleString()} ${listing.distance_unit}`} />
        ) : null}
        {listing.transmission ? (
          <Line label="Transmission" value={listing.transmission.charAt(0).toUpperCase() + listing.transmission.slice(1)} />
        ) : null}
        <Line label="Title" value={TITLE_LABEL[listing.title_status] ?? (listing.title_status.replace(/_/g, " ") || "Not given")} />
        <Line label="VIN" value={listing.vin_masked || "Not given"} />
        <Line
          label="Seller"
          value={`${listing.seller.first_name}${listing.seller.verified ? ", verified" : ""}`}
        />
      </Card>
      {listing.condition_report ? (
        <Card>
          <Text style={ui.h3}>Condition</Text>
          <Text style={ui.body}>{listing.condition_report}</Text>
        </Card>
      ) : null}

      <Notice>
        VRC Rides introduces buyers and sellers. Payment, inspection and title transfer happen directly
        between you. Never send money before seeing the car and its title.
      </Notice>

      {listing.is_seller ? (
        <Notice tone="warning">This is your listing. Manage offers under Buy &amp; sell.</Notice>
      ) : open ? (
        <Card>
          <Text style={ui.h3}>{listing.negotiable ? "Make an offer" : "Offer the asking price"}</Text>
          {sent ? (
            <Notice tone="success">Offer sent. You&apos;ll see the seller&apos;s answer under Buy &amp; sell.</Notice>
          ) : (
            <>
              {listing.negotiable ? (
                <TextField
                  label={`Your offer (${listing.currency})`}
                  value={amount}
                  onChangeText={setAmount}
                  keyboardType="decimal-pad"
                  placeholder={listing.asking_price}
                />
              ) : null}
              <TextField label="Message (optional)" value={message} onChangeText={setMessage} multiline />
              <ErrorText message={action.error} />
              <Button label={user ? "Send offer" : "Log in to make an offer"} onPress={offer} loading={action.busy} />
            </>
          )}
          <Button label="Message the seller" variant="secondary" onPress={messageSeller} />
        </Card>
      ) : (
        <Notice>This car isn&apos;t taking offers right now.</Notice>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  gallery: { marginHorizontal: -spacing.md },
  photo: { aspectRatio: 4 / 3, backgroundColor: palette.surfaceAlt, borderRadius: radius.sm, marginRight: spacing.sm },
});
