import { useRouter } from "expo-router";

import { Screen } from "@/components/Screen";
import { EMPTY_SALE, SaleForm } from "@/components/SaleForm";
import { Notice } from "@/components/UI";

/** Saved as a draft first; photos, paperwork and publishing are on the next screen. */
export default function NewSaleScreen(): React.JSX.Element {
  const router = useRouter();
  return (
    <Screen scroll>
      <Notice>Saved as a draft. Add photos next, then publish. No listing fee.</Notice>
      <SaleForm
        initial={EMPTY_SALE}
        submitLabel="Save draft and add photos"
        onSaved={(l) => router.replace({ pathname: "/sell/[id]", params: { id: String(l.id), tab: "photos" } })}
      />
    </Screen>
  );
}
