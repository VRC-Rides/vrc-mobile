import { useRouter } from "expo-router";

import { CarForm, EMPTY_CAR } from "@/components/CarForm";
import { Screen } from "@/components/Screen";
import { Notice } from "@/components/UI";

/** Step 1: save the car. Photos, calendar and the listing checklist follow on its edit screen. */
export default function NewCarScreen(): JSX.Element {
  const router = useRouter();
  return (
    <Screen scroll>
      <Notice>About 5 minutes. Next you add photos, then the car goes live when the checklist is complete.</Notice>
      <CarForm
        initial={EMPTY_CAR}
        submitLabel="Save and add photos"
        onSaved={(car) => router.replace({ pathname: "/car/[id]", params: { id: String(car.id), tab: "photos" } })}
      />
    </Screen>
  );
}
