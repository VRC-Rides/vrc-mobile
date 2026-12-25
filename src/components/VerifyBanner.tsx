import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { resendVerification } from "@/api/account";
import { errorMessage } from "@/api/vrc";
import { useAuth } from "@/auth/AuthContext";
import { Button } from "@/components/Button";
import { Card, Notice, ui } from "@/components/UI";
import { spacing } from "@/theme/tokens";

/** Shown to signed-in users whose email is not verified yet. Renders nothing otherwise. */
export function VerifyBanner(): JSX.Element | null {
  const { user, refresh } = useAuth();
  const [message, setMessage] = useState<string | null>(null);
  if (!user || user.email_verified !== false) return null;
  return (
    <Card>
      <Notice tone="warning">
        Verify your email to book, list a car, make offers or send messages. Check your inbox for the link.
      </Notice>
      {message ? <Text style={ui.muted}>{message}</Text> : null}
      <View style={styles.row}>
        <View style={styles.flex}>
          <Button
            label="Resend email"
            variant="secondary"
            onPress={() =>
              resendVerification()
                .then((r) => setMessage(r.detail || "Email sent."))
                .catch((err) => setMessage(errorMessage(err)))
            }
          />
        </View>
        <View style={styles.flex}>
          <Button label="I verified" variant="ghost" onPress={() => void refresh()} />
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: spacing.sm },
  flex: { flex: 1 },
});
