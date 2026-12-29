import { RefreshControl, ScrollView, Text, View } from "react-native";
import { useState } from "react";

import { payments, type Payment, type PayoutState, type PayoutTotals } from "@/api/vrc";
import { ErrorState } from "@/components/ErrorState";
import { Card, Chip, Empty, Line, Loading, useUi } from "@/components/UI";
import { useLoad, useReloadOnFocus } from "@/hooks/useLoad";
import { PAYOUT_FILTERS, payoutWords } from "@/lib/earnings";
import { localDate, money } from "@/lib/format";
import { makeStyles, palette } from "@/theme/tokens";

const useStyles = makeStyles((t) => ({
  page: { backgroundColor: palette.bg },
  content: { padding: t.gutter, gap: t.spacing.md, width: "100%", maxWidth: t.px(46), alignSelf: "center" },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: t.spacing.xs },
  head: { ...t.typography.bodyStrong, color: palette.text },
}));

/** What the owner earns: totals by state, a filter, and each payment's payout in the API's own words. */
export default function EarningsScreen(): React.JSX.Element {
  const ui = useUi();
  const styles = useStyles();
  const [filter, setFilter] = useState<PayoutState | "">("");
  const { data, loading, error, reload } = useLoad<{ results: Payment[]; totals: PayoutTotals }>(
    () => payments.earnings(filter || undefined),
    [filter],
  );
  useReloadOnFocus(reload);
  if (error && !data) return <ErrorState message={error} onRetry={reload} />;
  const currency = data?.results[0]?.currency ?? "USD";
  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={loading && !!data} onRefresh={reload} />}>
      {data ? (
        <Card>
          <Text style={ui.h3}>Totals</Text>
          <Line label="Upcoming" value={money(data.totals.upcoming, currency)} />
          <Line label="On hold" value={money(data.totals.on_hold, currency)} />
          <Line label="Paid" value={money(data.totals.paid, currency)} strong />
        </Card>
      ) : null}
      <View style={styles.chips}>
        {PAYOUT_FILTERS.map((f) => (
          <Chip key={f.label} label={f.label} selected={filter === f.value} onPress={() => setFilter(f.value)} />
        ))}
      </View>
      {loading && !data ? <Loading /> : null}
      {data?.results.map((p) => {
        const w = payoutWords(p);
        return (
          <Card key={p.id}>
            <Text style={styles.head}>{p.vehicle_name ?? `Booking ${p.booking}`}</Text>
            {p.trip_start ? <Text style={ui.muted}>{`${localDate(p.trip_start)} to ${localDate(p.trip_end)}`}</Text> : null}
            <Line label={w.state} value={w.amount} strong />
            <Text style={ui.body}>{w.detail}</Text>
            {w.charged ? <Text style={ui.muted}>{w.charged}</Text> : null}
          </Card>
        );
      })}
      {data && !data.results.length ? <Empty title="No payments here" body="Payments for your cars' trips appear here, with when you are paid." /> : null}
    </ScrollView>
  );
}
