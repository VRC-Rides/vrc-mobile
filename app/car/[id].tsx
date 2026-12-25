import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { Text, View } from "react-native";

import { cars, type OwnerVehicle } from "@/api/vrc";
import { Button } from "@/components/Button";
import { CarCalendar } from "@/components/CarCalendar";
import { CarForm, draftFromCar } from "@/components/CarForm";
import { ErrorState } from "@/components/ErrorState";
import { PhotoManager } from "@/components/PhotoManager";
import { Screen } from "@/components/Screen";
import { Card, ErrorText, Loading, Notice, Segmented, ui } from "@/components/UI";
import { useAction, useLoad } from "@/hooks/useLoad";

type Tab = "details" | "photos" | "calendar";

/** Edit a car: details and price, photos, and the availability calendar. */
export default function EditCarScreen(): JSX.Element {
  const router = useRouter();
  const params = useLocalSearchParams<{ id: string; tab?: string }>();
  const id = Number(params.id);
  const [tab, setTab] = useState<Tab>(params.tab === "photos" || params.tab === "calendar" ? params.tab : "details");
  const [saved, setSaved] = useState(false);
  const { data: car, loading, error, reload } = useLoad<OwnerVehicle>(() => cars.mineOne(id), [id]);
  const toggle = useAction();

  if (loading && !car) return <Screen><Loading /></Screen>;
  if (error || !car) return <ErrorState message={error ?? undefined} onRetry={reload} />;

  const open = car.checklist?.filter((c) => !c.done) ?? [];

  return (
    <Screen scroll>
      <Text style={ui.h3}>
        {car.year} {car.make} {car.model}
      </Text>
      <Card>
        {car.is_listed ? (
          <Notice tone="success">Live: renters can find and book this car.</Notice>
        ) : open.length ? (
          <>
            <Text style={ui.h3}>To go live</Text>
            {open.map((c) => (
              <Text key={c.code} style={ui.body}>
                {"\u2022"} {c.label}
              </Text>
            ))}
          </>
        ) : (
          <Notice>Not listed yet.</Notice>
        )}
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
      </Card>
      <Segmented<Tab>
        options={[
          { value: "details", label: "Details" },
          { value: "photos", label: "Photos" },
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
          onChange={reload}
        />
      ) : null}
      {tab === "calendar" ? <CarCalendar carId={car.id} /> : null}
      <Button label="Done" variant="ghost" onPress={() => router.back()} />
    </Screen>
  );
}
