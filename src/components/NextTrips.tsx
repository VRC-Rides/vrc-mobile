import { useRouter } from "expo-router";
import { Text, View } from "react-native";

import { bookings, rows, type Booking } from "@/api/vrc";
import { useAuth } from "@/auth/AuthContext";
import { BookingRow } from "@/components/BookingRow";
import { useLoad, useReloadOnFocus } from "@/hooks/useLoad";
import { nextTrips } from "@/lib/tripStages";
import { makeStyles, palette } from "@/theme/tokens";

const useStyles = makeStyles((t) => ({
  head: { ...t.typography.h3, color: palette.text, paddingTop: t.spacing.md },
}));

/** The next trips of this person, as renter and as owner, after what needs them now. Nothing finished, canceled or declined. */
export function NextTrips(): React.JSX.Element | null {
  const styles = useStyles();
  const router = useRouter();
  const { user } = useAuth();
  const { data, reload } = useLoad<Booking[]>(async () => {
    const [mine, owned] = await Promise.all([
      bookings.list({ as: "renter" }).catch(() => []),
      user?.is_owner ? bookings.list({ as: "owner" }).catch(() => []) : Promise.resolve([]),
    ]);
    return [...rows(mine), ...rows(owned)];
  }, [user?.id]);
  useReloadOnFocus(reload);
  const list = nextTrips(data ?? []);
  if (!list.length) return null;
  return (
    <View>
      <Text style={styles.head} accessibilityRole="header">
        Next trips
      </Text>
      {list.map((b) => (
        <BookingRow key={b.id} b={b} onPress={() => router.push({ pathname: "/booking/[id]", params: { id: String(b.id) } })} />
      ))}
    </View>
  );
}
