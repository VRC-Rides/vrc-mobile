import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { ApiError } from "@/api/client";
import { getMyKyc, submitMyKyc, type KYCProfile } from "@/api/kyc";
import { Button } from "@/components/Button";
import { ErrorState } from "@/components/ErrorState";
import { Screen } from "@/components/Screen";
import { TextField } from "@/components/TextField";
import { palette, radius, spacing, typography } from "@/theme/tokens";

const DOC_TYPES = [
  { value: "passport", label: "Passport" },
  { value: "drivers_license", label: "Driver's License" },
  { value: "aadhaar", label: "Aadhaar (IN)" },
  { value: "national_id", label: "National ID" },
] as const;

const STATUS_COLORS: Record<KYCProfile["status"], { bg: string; fg: string }> = {
  approved: { bg: palette.success, fg: palette.primaryFg },
  rejected: { bg: palette.danger, fg: palette.primaryFg },
  pending: { bg: palette.accent, fg: palette.headerBg },
};

export default function HostKycScreen(): JSX.Element {
  const [existing, setExisting] = useState<KYCProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [docType, setDocType] = useState<string>(DOC_TYPES[0]!.value);
  const [docNumber, setDocNumber] = useState("");

  useEffect(() => {
    void (async () => {
      try {
        setExisting(await getMyKyc());
      } catch (err) {
        setError(err instanceof ApiError ? err.message : "Failed to load KYC.");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  async function handleSubmit(): Promise<void> {
    if (!docNumber.trim()) {
      setError("Please enter your document number.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const profile = await submitMyKyc({ document_type: docType, document_number: docNumber.trim() });
      setExisting(profile);
      setDocNumber("");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Submission failed.");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <Screen>
        <Text style={styles.muted}>Loading…</Text>
      </Screen>
    );
  }

  return (
    <Screen scroll>
      <Text style={styles.title}>Identity verification</Text>
      <Text style={styles.muted}>
        Verify your identity before listing vehicles. An admin reviews within 1–2 business days.
      </Text>

      {existing ? (
        <View style={styles.card}>
          <View style={styles.row}>
            <Text style={styles.cardTitle}>Your submission</Text>
            <View style={[styles.badge, { backgroundColor: STATUS_COLORS[existing.status].bg }]}>
              <Text style={[styles.badgeText, { color: STATUS_COLORS[existing.status].fg }]}>
                {existing.status.toUpperCase()}
              </Text>
            </View>
          </View>
          <Text style={styles.body}>Document: {existing.document_type}</Text>
          <Text style={styles.body}>Number: {existing.document_number}</Text>
          <Text style={styles.muted}>
            Submitted {new Date(existing.submitted_at).toLocaleDateString()}
          </Text>
          {existing.status === "rejected" ? (
            <Text style={styles.error}>
              Your submission was rejected. Contact support to re-submit.
            </Text>
          ) : null}
        </View>
      ) : (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Submit your document</Text>
          <Text style={styles.label}>Document type</Text>
          <View style={styles.choices}>
            {DOC_TYPES.map((d) => {
              const active = d.value === docType;
              return (
                <Pressable
                  key={d.value}
                  onPress={() => setDocType(d.value)}
                  style={[styles.choice, active && styles.choiceActive]}
                >
                  <Text style={[styles.choiceText, active && styles.choiceTextActive]}>
                    {d.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <TextField
            label="Document number"
            value={docNumber}
            onChangeText={setDocNumber}
            autoCapitalize="characters"
            placeholder="e.g. AB1234567"
            error={error}
          />
          <Button label="Submit for review" onPress={handleSubmit} loading={submitting} />
        </View>
      )}

      {existing && error ? <ErrorState message={error} /> : null}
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
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  cardTitle: { ...typography.h3, color: palette.text },
  body: { ...typography.body, color: palette.text },
  label: { ...typography.small, color: palette.text, fontWeight: "600" },
  error: { ...typography.small, color: palette.danger },
  badge: { paddingHorizontal: spacing.sm, paddingVertical: 2, borderRadius: radius.pill },
  badgeText: { ...typography.small, fontWeight: "700" },
  choices: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  choice: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.surface,
  },
  choiceActive: { borderColor: palette.primary, backgroundColor: palette.primary },
  choiceText: { ...typography.small, color: palette.text },
  choiceTextActive: { color: palette.primaryFg, fontWeight: "700" },
});
