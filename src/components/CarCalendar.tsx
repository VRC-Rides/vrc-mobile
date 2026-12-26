import { useState } from "react";
import { Text, View } from "react-native";

import { cars, type BlockedDate } from "@/api/vrc";
import { Button } from "@/components/Button";
import { DateField } from "@/components/DateField";
import { TextField } from "@/components/TextField";
import { Card, Empty, ErrorText, Loading, useUi } from "@/components/UI";
import { useAction, useLoad } from "@/hooks/useLoad";
import { isoDay } from "@/lib/format";
import { makeStyles } from "@/theme/tokens";

/** Block and unblock dates so renters cannot book them. Booked trips show on the web calendar. */
export function CarCalendar({ carId }: { carId: number }): JSX.Element {
  const ui = useUi();
  const styles = useStyles();
  const { data, loading, reload } = useLoad<BlockedDate[]>(async () => {
    const r = await cars.blockedDates(carId);
    return Array.isArray(r) ? r : [];
  }, [carId]);
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [reason, setReason] = useState("");
  const action = useAction();
  const today = new Date();

  async function block(): Promise<void> {
    if (!start || !end) return action.setError("Choose the first and last day.");
    if (end < start) return action.setError("The last day cannot be before the first day.");
    const ok = await action.run(() => cars.addBlockedDate(carId, { start_date: start, end_date: end, reason }));
    if (ok !== undefined) {
      setStart("");
      setEnd("");
      setReason("");
      await reload();
    }
  }

  return (
    <View style={styles.wrap}>
      <Card>
        <Text style={ui.h3}>Block dates</Text>
        <DateField label="First day" value={start} onChange={setStart} minimumDate={today} />
        <DateField label="Last day" value={end} onChange={setEnd} minimumDate={start ? new Date(start + "T00:00:00") : today} />
        <TextField label="Reason (optional, private)" value={reason} onChangeText={setReason} />
        <ErrorText message={action.error} />
        <Button label="Block these dates" onPress={block} loading={action.busy} />
      </Card>
      <Text style={ui.h3}>Blocked</Text>
      {loading && !data ? <Loading /> : null}
      {data && data.length === 0 ? <Empty title="Nothing blocked" body="Renters can book any free date." /> : null}
      {data?.map((b) => (
        <Card key={b.id}>
          <Text style={ui.body}>
            {b.start_date} to {b.end_date}
            {b.reason ? `, ${b.reason}` : ""}
          </Text>
          <Button
            label="Unblock"
            variant="ghost"
            onPress={async () => {
              if ((await action.run(() => cars.removeBlockedDate(carId, b.id))) !== undefined) await reload();
            }}
          />
        </Card>
      ))}
      <Text style={ui.muted}>Today is {isoDay(today)}.</Text>
    </View>
  );
}

const useStyles = makeStyles((t) => ({ wrap: { gap: t.spacing.md } }));
