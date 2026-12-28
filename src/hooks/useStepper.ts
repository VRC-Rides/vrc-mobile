import { useMemo, useState } from "react";
import { useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useStepBack } from "@/lib/stepBack";
import { pageIndex, pagesFor, placeOf, roomForBlocks, type Page, type Place, type StepGroup } from "@/lib/steps";
import { useTokens } from "@/theme/tokens";

/**
 * Splits groups of questions into pages that fit the window (see lib/steps) and takes Back one page at a time.
 * Used by sign-up and log in; checkout does the same by hand because it adds the card page.
 */
export function useStepper(groups: StepGroup[]): {
  pages: Page[];
  index: number;
  page: Page | undefined;
  go: (i: number) => void;
  isLast: boolean;
} {
  const t = useTokens();
  const { fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const metrics = useMemo(() => ({ rem: t.rem, fontScale, width: t.width - 2 * t.gutter, control: t.controlTall }), [t, fontScale]);
  const room = roomForBlocks(t.height, metrics, insets, false);
  const pages = useMemo(() => pagesFor(groups, room, metrics), [groups, room, metrics]);
  const [at, setAt] = useState<Place>({ group: groups[0]?.id ?? "", sub: 0 });
  const index = Math.max(0, pageIndex(pages, at));
  const go = (i: number): void => setAt(placeOf(pages, Math.max(0, Math.min(pages.length - 1, i))));
  useStepBack(() => {
    if (index <= 0) return false;
    go(index - 1);
    return true;
  });
  return { pages, index, page: pages[index], go, isLast: index === pages.length - 1 };
}
