import { Screen } from "@/components/Screen";
import { OwnerCalendar } from "@/components/OwnerCalendar";

/** Bookings and blocked days of all my cars, one car at a time. */
export default function CalendarScreen(): React.JSX.Element {
  return (
    <Screen scroll>
      <OwnerCalendar />
    </Screen>
  );
}
