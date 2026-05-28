import { useEffect, useState } from "react";
import { Linking, StyleSheet, Text, View } from "react-native";

import { ApiError } from "@/api/client";
import { listMyOrganizations, type Organization } from "@/api/organizations";
import {
  getOrgPayoutSettings,
  setRazorpayAccount,
  startStripeConnect,
  type OrgPayoutSettings,
} from "@/api/payouts";
import { Button } from "@/components/Button";
import { ErrorState } from "@/components/ErrorState";
import { Screen } from "@/components/Screen";
import { TextField } from "@/components/TextField";
import { palette, radius, spacing, typography } from "@/theme/tokens";

export default function HostPayoutsScreen(): JSX.Element {
  const [org, setOrg] = useState<Organization | null>(null);
  const [settings, setSettings] = useState<OrgPayoutSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [stripeBusy, setStripeBusy] = useState(false);
  const [razorpayBusy, setRazorpayBusy] = useState(false);
  const [razorpayId, setRazorpayId] = useState("");

  useEffect(() => {
    void (async () => {
      try {
        const orgs = await listMyOrganizations();
        const first = orgs[0] ?? null;
        setOrg(first);
        if (first) {
          const s = await getOrgPayoutSettings(first.id);
          setSettings(s);
          setRazorpayId(s.razorpay_account_id || "");
        }
      } catch (err) {
        setError(err instanceof ApiError ? err.message : "Failed to load payout settings.");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  async function handleStripe(): Promise<void> {
    if (!org) return;
    setStripeBusy(true);
    setError(null);
    try {
      const link = await startStripeConnect(org.id, {
        // Deep links back into the app after Stripe-hosted onboarding.
        returnUrl: "vrcrides://host/payouts?stripe_return=1",
        refreshUrl: "vrcrides://host/payouts",
      });
      await Linking.openURL(link.url);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not start Stripe onboarding.");
    } finally {
      setStripeBusy(false);
    }
  }

  async function handleRazorpay(): Promise<void> {
    if (!org || !razorpayId.trim()) {
      setError("Enter your Razorpay fund_account_id (fa_…).");
      return;
    }
    setRazorpayBusy(true);
    setError(null);
    try {
      const updated = await setRazorpayAccount(org.id, razorpayId.trim());
      setSettings(updated);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to save Razorpay account.");
    } finally {
      setRazorpayBusy(false);
    }
  }

  if (loading) {
    return (
      <Screen>
        <Text style={styles.muted}>Loading…</Text>
      </Screen>
    );
  }

  if (!org) {
    return (
      <Screen>
        <ErrorState
          title="No organization"
          message="You need to belong to an organization before setting up payouts."
        />
      </Screen>
    );
  }

  const stripeStatus = settings?.stripe_charges_enabled
    ? "Charges enabled"
    : settings?.stripe_details_submitted
      ? "Under review"
      : settings?.stripe_account_id
        ? "Incomplete"
        : "Not started";

  return (
    <Screen scroll>
      <Text style={styles.title}>Payouts</Text>
      <Text style={styles.muted}>
        Customers can&rsquo;t pay for your bookings until your org has a working payout account.
      </Text>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Stripe Connect (US) — {stripeStatus}</Text>
        <Text style={styles.muted}>
          Connect a Stripe Express account to receive payments. We&rsquo;ll open Stripe&rsquo;s
          hosted onboarding in your browser.
        </Text>
        <Button
          label={settings?.stripe_account_id ? "Continue Stripe onboarding" : "Start Stripe Connect"}
          onPress={handleStripe}
          loading={stripeBusy}
        />
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>
          Razorpay (India) — {settings?.razorpay_account_id ? "Registered" : "Not registered"}
        </Text>
        <Text style={styles.muted}>
          Paste the fund_account_id (fa_…) from your Razorpay dashboard.
        </Text>
        <TextField
          label="Razorpay fund_account_id"
          value={razorpayId}
          onChangeText={setRazorpayId}
          placeholder="fa_XXXXXXXXXXXX"
          autoCapitalize="none"
        />
        <Button label="Save" variant="secondary" onPress={handleRazorpay} loading={razorpayBusy} />
      </View>

      {error ? <Text style={styles.error}>{error}</Text> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { ...typography.h1, color: palette.text },
  muted: { ...typography.body, color: palette.textMuted },
  card: {
    backgroundColor: palette.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: palette.border,
    padding: spacing.md,
    gap: spacing.sm,
  },
  cardTitle: { ...typography.h3, color: palette.text },
  error: { ...typography.body, color: palette.danger },
});
