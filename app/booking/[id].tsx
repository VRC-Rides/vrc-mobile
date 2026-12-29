import { ownerClaimRow } from "@/lib/claimWords";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { Alert, RefreshControl, ScrollView, Text, View } from "react-native";

import { bookings, cars, inbox, rows, type Booking, type Conversation, type Requirements } from "@/api/vrc";
import { Button } from "@/components/Button";
import { DamageClaimSection } from "@/components/DamageClaim";
import { DepositActions } from "@/components/DepositActions";
import { InsuranceProofForm } from "@/components/InsuranceProofForm";
import { ErrorState } from "@/components/ErrorState";
import { PickupCard } from "@/components/PickupCard";
import { PriceLines } from "@/components/PriceLines";
import { TextField } from "@/components/TextField";
import { CancelPanel, ReviewPanel } from "@/components/TripActions";
import { ChecksPanel } from "@/components/TripSteps";
import { TripStages } from "@/components/TripStages";
import { Badge, Card, ErrorText, Line, Loading, Notice, Title, useUi } from "@/components/UI";
import { useAction, useLoad } from "@/hooks/useLoad";
import { ACCEPT_TEXT, deadlineLine, otherCarsFilters, profileLines, showsDueMoney } from "@/lib/bookingWords";
import { bookingBadgeLabel, heldText, money, pickupLabel, returnLabel } from "@/lib/format";
import { nextStep } from "@/lib/tripStages";
import { makeStyles, palette } from "@/theme/tokens";

/** One trip page for both sides: the renter and the car's owner. */
export default function BookingScreen(): React.JSX.Element {
  const ui = useUi();
  const styles = useStyles();
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { data: b, loading, error, reload } = useLoad<Booking>(() => bookings.get(id), [id]);
  const { data: req } = useLoad<Requirements | null>(
    async () => (b?.can_pay ? bookings.requirements(b.id) : null),
    [b?.id, b?.can_pay],
  );
  // The thread about this trip, for the other person's name and the latest message.
  const { data: thread } = useLoad<Conversation | null>(async () => {
    const list = rows(await inbox.list());
    return list.find((c) => c.subject.type === "booking" && c.subject.id === Number(id)) ?? null;
  }, [id]);
  // A trip still waiting for the owner has no thread yet, so the owner's name comes from the car.
  const { data: carOwner } = useLoad<string>(
    async () => (b && b.viewer_role === "renter" ? ((await cars.get(b.vehicle)).owner?.name ?? "") : ""),
    [b?.id, b?.viewer_role],
  );
  const [declineReason, setDeclineReason] = useState("");
  const action = useAction();

  if (loading && !b) return <Loading />;
  if (error || !b) return <ErrorState message={error ?? "Booking not found."} onRetry={reload} />;

  const owner = b.viewer_role === "owner";
  const blockers = req?.blockers ?? [];
  const answering = owner && (b.status === "requested" || (b.status === "held" && !!b.can_accept));
  const held = heldText(b, owner);
  const otherFirst = (owner ? b.renter_name : thread?.other_party?.first_name ?? carOwner ?? "").split(" ")[0] ?? "";
  const next = nextStep(b, otherFirst);
  const deadline = deadlineLine(b);
  const dueMoney = showsDueMoney(b);
  const otherCars = otherCarsFilters(b);

  const messageOther = async (): Promise<void> => {
    const c = await action.run(() => inbox.start({ booking: b.id }));
    if (c) router.push({ pathname: "/messages/[id]", params: { id: String(c.id) } });
  };
  const confirmAccept = (): void =>
    Alert.alert(
      "Accept this request?",
      `${ACCEPT_TEXT} ${money(b.total_amount, b.currency)} for ${b.renter_name}.`,
      [
      { text: "Not yet", style: "cancel" },
      { text: "Accept request", onPress: async () => (await action.run(() => bookings.accept(b.id))) && reload() },
      ],
    );
  const confirmDecline = (): void =>
    Alert.alert("Decline this request?", `${b.renter_name} will be told it was declined. This cannot be undone.`, [
      { text: "Keep request", style: "cancel" },
      {
        text: "Decline request",
        style: "destructive",
        onPress: async () => (await action.run(() => bookings.decline(b.id, declineReason.trim()))) && reload(),
      },
    ]);

  return (
    <ScrollView
      style={styles.page}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} />}
    >
      <Stack.Screen options={{ title: answering ? "Booking request" : "Trip" }} />
      <Title>{b.vehicle_name}</Title>
      <Badge status={b.status} label={bookingBadgeLabel(b)} />
      <TripStages b={b} />
      {otherCars ? (
        <Button
          label="See other free cars for these dates"
          variant="secondary"
          onPress={() => router.push({ pathname: "/search", params: { f: JSON.stringify(otherCars) } })}
        />
      ) : null}
      {held ? (
        <Card>
          <Text style={ui.body}>{held}</Text>
          {deadline ? <Text style={ui.muted}>{deadline}</Text> : null}
        </Card>
      ) : null}
      {next.text ? (
        <Card>
          <Text style={ui.h3}>Next step</Text>
          <Text style={ui.body}>{next.text}</Text>
        </Card>
      ) : null}
      {b.can_pay ? (
        <Card>
          {blockers.length ? (
            <>
              <Notice tone="warning">Before paying: {blockers.join(" ")}</Notice>
              <Button label="Add my driver license" variant="secondary" onPress={() => router.push("/settings/documents")} />
              <InsuranceProofForm bookingId={b.id} onDone={reload} />
            </>
          ) : null}
          <Button
            label={`Pay ${money(b.total_amount, b.currency)}`}
            disabled={blockers.length > 0}
            onPress={() => router.push({ pathname: "/booking/payment", params: { bookingId: String(b.id) } })}
          />
        </Card>
      ) : null}

      {answering ? (
        <Card>
          <Text style={ui.h3}>Booking request</Text>
          {b.renter_profile ? (
            <View accessibilityLabel="About the renter" testID="renter-profile">
              <Text style={ui.body}>{b.renter_profile.first_name}</Text>
              {profileLines(b.renter_profile).map((l) => (
                <Text key={l} style={ui.muted}>
                  {l}
                </Text>
              ))}
            </View>
          ) : null}
          {deadline && !held ? <Text style={ui.muted}>{deadline}</Text> : null}
          <Text style={ui.muted}>{ACCEPT_TEXT}</Text>
          <ErrorText message={action.error} />
          <Button label="Accept" loading={action.busy} onPress={confirmAccept} />
          <TextField label="Reason for declining (optional)" value={declineReason} onChangeText={setDeclineReason} />
          <Button label="Decline" variant="secondary" onPress={confirmDecline} />
          <Button label="Message the renter" variant="ghost" onPress={messageOther} />
        </Card>
      ) : null}

      <Card>
        <Line label="Pickup" value={pickupLabel(b)} />
        <Line label="Return" value={returnLabel(b)} />
        <Line label="City" value={b.city} />
        {otherFirst ? <Line label={owner ? "Renter" : "Owner"} value={(!owner && b.pickup?.owner_name) || otherFirst} /> : null}
        {deadline && !held && !answering ? <Text style={ui.muted}>{deadline}</Text> : null}
        {b.renter_message ? <Text style={ui.body}>“{b.renter_message}”</Text> : null}
        {b.deposit_text ? <Text style={ui.muted}>{b.deposit_text}</Text> : null}
        {b.late_pickup_text ? <Text style={ui.muted} testID="late-pickup">{b.late_pickup_text}</Text> : null}
      </Card>

      <Card>
        {dueMoney ? null : <Text style={ui.muted}>Nothing is due for this booking.</Text>}
        <PriceLines
          q={{
            currency: b.currency,
            days: b.days,
            subtotal: b.subtotal,
            addon_amount: b.addon_amount,
            service_fee: b.service_fee,
            tax: b.tax_amount,
            total: b.total_amount,
            deposit: dueMoney ? b.deposit_amount : "0",
          }}
        />
        {owner && b.owner_payout_amount && dueMoney ? (
          <Line label="Your payout (after commission)" value={money(b.owner_payout_amount, b.currency)} strong />
        ) : null}
        {owner && ownerClaimRow(b.money?.claim) ? <Line label={ownerClaimRow(b.money?.claim)!.label} value={ownerClaimRow(b.money?.claim)!.value} /> : null}
        {Number(b.refund_amount) > 0 ? <Line label="Refunded" value={money(b.refund_amount, b.currency)} /> : null}
      </Card>

      {thread ? (
        <Card>
          <Text style={ui.h3}>Messages</Text>
          {thread.last_message ? (
            <Text style={ui.body}>
              {thread.last_message}
            </Text>
          ) : (
            <Text style={ui.muted}>No messages yet.</Text>
          )}
          <Button
            label={thread.unread_count ? `Open conversation (${thread.unread_count} new)` : "Open conversation"}
            variant="secondary"
            onPress={() => router.push({ pathname: "/messages/[id]", params: { id: String(thread.id) } })}
          />
        </Card>
      ) : null}

      {b.pickup ? <PickupCard pickup={b.pickup} role={b.viewer_role} showOwnerName={!otherFirst} /> : null}

      <DepositActions b={b} onDone={reload} />
      <ChecksPanel b={b} onDone={reload} />
      <DamageClaimSection b={b} onMessage={messageOther} onDone={reload} />
      <ReviewPanel b={b} />
      {answering ? null : <CancelPanel b={b} onDone={reload} />}

      {answering ? null : (
        <Button label={owner ? "Message the renter" : "Message the owner"} variant="ghost" onPress={messageOther} />
      )}
    </ScrollView>
  );
}

const useStyles = makeStyles((t) => ({
  page: { backgroundColor: palette.bg },
  content: { padding: t.gutter, gap: t.spacing.md },
}));
