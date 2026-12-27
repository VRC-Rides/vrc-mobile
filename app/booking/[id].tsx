import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { Alert, RefreshControl, ScrollView, Text } from "react-native";

import { bookings, inbox, type Booking, type Requirements } from "@/api/vrc";
import { Button } from "@/components/Button";
import { InsuranceProofForm } from "@/components/InsuranceProofForm";
import { ErrorState } from "@/components/ErrorState";
import { PriceLines } from "@/components/PriceLines";
import { TextField } from "@/components/TextField";
import { CancelPanel, ChecksPanel, ReviewPanel } from "@/components/TripActions";
import { Badge, Card, ErrorText, Line, Loading, Notice, Title, useUi } from "@/components/UI";
import { useAction, useLoad } from "@/hooks/useLoad";
import { bookingBadgeLabel, localDate, money } from "@/lib/format";
import { makeStyles, palette } from "@/theme/tokens";

/** One trip page for both sides: the renter and the car's owner. */
export default function BookingScreen(): JSX.Element {
  const ui = useUi();
  const styles = useStyles();
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { data: b, loading, error, reload } = useLoad<Booking>(() => bookings.get(id), [id]);
  const { data: req } = useLoad<Requirements | null>(
    async () => (b?.can_pay ? bookings.requirements(b.id) : null),
    [b?.id, b?.can_pay],
  );
  const [declineReason, setDeclineReason] = useState("");
  const action = useAction();

  if (loading && !b) return <Loading />;
  if (error || !b) return <ErrorState message={error ?? "Booking not found."} onRetry={reload} />;

  const owner = b.viewer_role === "owner";
  const blockers = req?.blockers ?? [];
  const answering = owner && b.status === "requested";

  const messageOther = async (): Promise<void> => {
    const c = await action.run(() => inbox.start({ booking: b.id }));
    if (c) router.push({ pathname: "/messages/[id]", params: { id: String(c.id) } });
  };
  const confirmAccept = (): void =>
    Alert.alert("Accept this request?", `${b.renter_name} will be asked to pay ${money(b.total_amount, b.currency)}.`, [
      { text: "Not yet", style: "cancel" },
      { text: "Accept request", onPress: async () => (await action.run(() => bookings.accept(b.id))) && reload() },
    ]);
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
      <Card>
        <Line label="Pickup" value={localDate(b.start_at, b.timezone, true)} />
        <Line label="Return" value={localDate(b.end_at, b.timezone, true)} />
        <Line label={owner ? "Renter" : "City"} value={owner ? b.renter_name : b.city} />
        {b.expires_at && ["requested", "awaiting_payment"].includes(b.status) ? (
          <Text style={ui.muted}>
            {b.status === "requested" ? "Owner must answer by " : "Pay by "}
            {localDate(b.expires_at, b.timezone, true)}
          </Text>
        ) : null}
        {b.renter_message ? <Text style={ui.body}>“{b.renter_message}”</Text> : null}
      </Card>

      <Card>
        <PriceLines
          q={{
            currency: b.currency,
            days: b.days,
            subtotal: b.subtotal,
            addon_amount: b.addon_amount,
            service_fee: b.service_fee,
            tax: b.tax_amount,
            total: b.total_amount,
            deposit: b.deposit_amount,
          }}
        />
        {owner && b.owner_payout_amount ? (
          <Line label="Your payout (after commission)" value={money(b.owner_payout_amount, b.currency)} strong />
        ) : null}
        {Number(b.refund_amount) > 0 ? <Line label="Refunded" value={money(b.refund_amount, b.currency)} /> : null}
      </Card>

      {b.pickup && (b.pickup.address_line || b.pickup.pickup_instructions) ? (
        <Card>
          <Text style={ui.h3}>Pickup</Text>
          <Text style={ui.body}>
            {b.pickup.address_line} {b.pickup.postal_code}
          </Text>
          {b.pickup.pickup_instructions ? <Text style={ui.muted}>{b.pickup.pickup_instructions}</Text> : null}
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
          <ErrorText message={action.error} />
          <Button label="Accept" loading={action.busy} onPress={confirmAccept} />
          <TextField label="Reason for declining (optional)" value={declineReason} onChangeText={setDeclineReason} />
          <Button label="Decline" variant="secondary" onPress={confirmDecline} />
          <Button label="Message the renter" variant="ghost" onPress={messageOther} />
        </Card>
      ) : null}

      <ChecksPanel b={b} onDone={reload} />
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
