import { useRouter } from "expo-router";

import { CarForm, EMPTY_CAR } from "@/components/CarForm";
import { Screen } from "@/components/Screen";
import { Notice } from "@/components/UI";

/** Step 1: save the car. Photos, calendar and the listing checklist follow on its edit screen. */
export default function NewCarScreen(): React.JSX.Element {
  const router = useRouter();
  return (
    <Screen scroll>
      <Notice>About 5 minutes. You can save and finish later: the car waits in My cars as a draft. It goes live once the checklist is complete.</Notice>
      <CarForm
        initial={EMPTY_CAR}
        submitLabel="Save and add photos"
        draftLabel="Save and finish later"
        onDraftSaved={() => router.replace("/(tabs)/sell")}
        onSaved={(car) => router.replace({ pathname: "/car/[id]", params: { id: String(car.id), tab: "photos" } })}
      />
    </Screen>
  );
}
