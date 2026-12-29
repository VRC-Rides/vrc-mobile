import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";

import { bookings, errorMessage, type Booking } from "@/api/vrc";
import { CardStep } from "@/components/CardStep";
import { ErrorState } from "@/components/ErrorState";
import { StepShell, StepSummary } from "@/components/StepShell";
import { Loading, Notice } from "@/components/UI";
import { depositLine, money, pickupLabel, returnLabel } from "@/lib/format";

/**
 * Checkout for a booking that is waiting for its card. The card is held, not charged (see CardStep).
 * The booking moves on by the server (webhook or status check), never by the app.
 */
export default function PaymentScreen(): React.JSX.Element {
  const router = useRouter();
  const { bookingId } = useLocalSearchParams<{ bookingId?: string }>();
  const [booking, setBooking] = useState<Booking | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!bookingId) {
      setError("No booking selected.");
      return;
    }
    let alive = true;
    bookings
      .get(bookingId)
      .then((b) => alive && setBooking(b))
      .catch((err) => alive && setError(errorMessage(err, "Could not start payment.")));
    return () => {
      alive = false;
    };
  }, [bookingId]);

  if (!booking) return error ? <ErrorState message={error} onRetry={() => router.back()} /> : <Loading label="Preparing secure payment…" />;

  return (
    <StepShell
      title="Your card"
      summary={<StepSummary name={booking.vehicle_name} dates={`${pickupLabel(booking)} to ${returnLabel(booking)}`} total={money(booking.total_amount, booking.currency)} deposit={depositLine(booking.deposit_amount, booking.currency)} />}
    >
      {booking.can_pay ? (
        <CardStep
          booking={booking}
          onDone={(b) => router.replace({ pathname: "/booking/[id]", params: { id: String(b.id) } })}
        />
      ) : (
        <Notice>This booking doesn&apos;t need payment right now.</Notice>
      )}
    </StepShell>
  );
}
