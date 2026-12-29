import { Linking, Text, View } from "react-native";

import type { Booking } from "@/api/vrc";
import { Button } from "@/components/Button";
import { Card, useUi } from "@/components/UI";
import { pickupAddress } from "@/lib/format";
import { makeStyles } from "@/theme/tokens";

const mapLink = (address: string): string => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;

/**
 * Where to collect the car: address, a link that opens the maps app, the owner's notes and how to reach the owner.
 * Shown only when the booking carries `pickup` (the server sends it while the trip is confirmed or on the road).
 */
export function PickupCard({ pickup, role, showOwnerName = true }: { pickup: NonNullable<Booking["pickup"]>; role?: Booking["viewer_role"]; showOwnerName?: boolean }): React.JSX.Element {
  const ui = useUi();
  const styles = useStyles();
  const address = pickupAddress(pickup);
  const notes = pickup.notes || pickup.instructions;
  const map = pickup.map_url || (address ? mapLink(address) : "");
  return (
    <Card>
      <Text style={ui.h3}>Pickup</Text>
      {address ? (
        <Text style={ui.body}>{address}</Text>
      ) : (
        <Text style={ui.muted}>
          {role === "owner"
            ? "You have not added a pickup address to this car. Add it on the car's page."
            : role === "admin"
              ? "This car has no pickup address."
              : "The owner has not added the pickup address yet. Message them."}
        </Text>
      )}
      {map ? <Button label="Open in maps" variant="secondary" onPress={() => void Linking.openURL(map)} /> : null}
      {notes ? <Text style={ui.muted}>{notes}</Text> : null}
      {pickup.owner_name || pickup.owner_phone ? (
        <View style={styles.contact}>
          {pickup.owner_name && showOwnerName ? <Text style={ui.body}>Owner: {pickup.owner_name}</Text> : null}
          {pickup.owner_phone ? (
            <Button label={`Call ${pickup.owner_phone}`} variant="ghost" onPress={() => void Linking.openURL(`tel:${pickup.owner_phone}`)} />
          ) : null}
        </View>
      ) : null}
    </Card>
  );
}

const useStyles = makeStyles((t) => ({ contact: { gap: t.spacing.xs } }));
