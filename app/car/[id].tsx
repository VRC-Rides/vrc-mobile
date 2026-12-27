import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { Text, View } from "react-native";

import { cars, type OwnerVehicle } from "@/api/vrc";
import { Button } from "@/components/Button";
import { CarPreview } from "@/components/CarPreview";
import { OwnerCalendar } from "@/components/OwnerCalendar";
import { CarForm, draftFromCar } from "@/components/CarForm";
import { ErrorState } from "@/components/ErrorState";
import { PhotoManager } from "@/components/PhotoManager";
import { Screen } from "@/components/Screen";
import { Card, ErrorText, Loading, Notice, Segmented, useUi } from "@/components/UI";
import { useAction, useLoad } from "@/hooks/useLoad";
import { makeStyles, palette } from "@/theme/tokens";

type Tab = "details" | "photos" | "preview" | "calendar";

/** Edit a car: details and price, photos, and the availability calendar. */
export default function EditCarScreen(): React.JSX.Element {
  const ui = useUi();
  const styles = useStyles();
  const router = useRouter();
  const params = useLocalSearchParams<{ id: string; tab?: string }>();
  const id = Number(params.id);
  const [tab, setTab] = useState<Tab>(params.tab === "photos" || params.tab === "calendar" || params.tab === "preview" ? params.tab : "details");
  const [saved, setSaved] = useState(false);
  const { data: car, loading, error, reload } = useLoad<OwnerVehicle>(() => cars.mineOne(id), [id]);
  const toggle = useAction();

  if (loading && !car) return <Screen><Loading /></Screen>;
  if (error || !car) return <ErrorState message={error ?? undefined} onRetry={reload} />;

  // Only the owner's version of a car has a checklist. Anyone else got the public page of it.
  if (!Array.isArray(car.checklist)) {
    return (
      <Screen>
        <ErrorState
          title="This car is not yours"
          message="You can only edit cars you list. Go back to My cars to see yours."
        />
        <Button label="My cars" variant="secondary" onPress={() => router.replace("/(tabs)/sell")} />
      </Screen>
    );
  }
  const checklist = car.checklist;

  return (
    <Screen scroll>
      <Text style={ui.h3}>
        {car.year} {car.make} {car.model}
      </Text>
      <Card>
        {car.is_listed ? (
          <Notice tone="success">Live: renters can find and book this car.</Notice>
        ) : checklist.length ? (
          <>
            <Text style={ui.h3}>To go live</Text>
            <Text style={ui.muted}>This is a draft. Your changes are saved; come back any time from My cars.</Text>
          </>
        ) : (
          <Notice>Not listed yet.</Notice>
        )}
        {(car.is_listed ? [] : checklist).map((c) => (
          <View key={c.code} style={styles.checkRow}>
            <Text style={[styles.mark, c.done ? styles.markDone : null]} accessibilityElementsHidden>
              {c.done ? "\u2713" : "\u25CB"}
            </Text>
            <Text
              style={[ui.body, c.done ? styles.doneText : null, styles.checkText]}
              accessibilityLabel={`${c.done ? "Done" : "To do"}: ${c.done ? c.label : (c.todo ?? c.label)}`}
            >
              {c.done ? c.label : (c.todo ?? c.label)}
            </Text>
          </View>
        ))}
        {/* A draft has no on/off switch: the owner presses Publish once nothing is missing. */}
        {car.is_draft && car.can_publish ? (
          <View>
            <Button
              label="Publish"
              loading={toggle.busy}
              onPress={async () => {
                if (await toggle.run(() => cars.publish(car.id))) await reload();
              }}
            />
            <ErrorText message={toggle.error} />
          </View>
        ) : null}
        {/* Pausing only makes sense for a live car; a paused one can be turned back on. */}
        {!car.is_draft && (car.is_listed || car.is_active === false) ? (
          <View>
            <Button
              label={car.is_active === false ? "Turn listing on" : "Pause listing"}
              variant="secondary"
              loading={toggle.busy}
              onPress={async () => {
                if (await toggle.run(() => cars.update(car.id, { is_active: car.is_active === false }))) await reload();
              }}
            />
            <ErrorText message={toggle.error} />
          </View>
        ) : null}
      </Card>
      <Segmented<Tab>
        options={[
          { value: "details", label: "Details" },
          { value: "photos", label: "Photos" },
          { value: "preview", label: "Preview" },
          { value: "calendar", label: "Calendar" },
        ]}
        value={tab}
        onChange={setTab}
      />
      {tab === "details" ? (
        <>
          {saved ? <Notice tone="success">Saved.</Notice> : null}
          <CarForm
            carId={car.id}
            initial={draftFromCar(car)}
            submitLabel="Save changes"
            draftLabel={car.is_listed ? undefined : "Save and finish later"}
            onDraftSaved={() => router.replace("/(tabs)/sell")}
            onSaved={() => {
              setSaved(true);
              void reload();
            }}
          />
        </>
      ) : null}
      {tab === "photos" ? (
        <PhotoManager
          photos={car.images}
          upload={(fd) => cars.addImage(car.id, fd)}
          remove={(imageId) => cars.removeImage(car.id, imageId)}
          reorder={(order) => cars.reorderImages(car.id, order)}
          onChange={reload}
        />
      ) : null}
      {tab === "preview" ? <CarPreview car={car} /> : null}
      {tab === "calendar" ? <OwnerCalendar carId={car.id} /> : null}
      <Button label="Done" variant="ghost" onPress={() => router.back()} />
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  checkRow: { flexDirection: "row", gap: t.spacing.sm, alignItems: "flex-start" },
  checkText: { flex: 1 },
  mark: { width: t.iconSmall, ...t.typography.body, color: palette.textMuted, textAlign: "center" },
  markDone: { color: palette.success },
  doneText: { color: palette.textMuted },
}));
