import type { ReactNode } from "react";
import { Text } from "react-native";

import { Button } from "@/components/Button";
import { Screen } from "@/components/Screen";
import { Notice, useUi } from "@/components/UI";
import { openWeb } from "@/lib/links";
import { useTradeBlock, type TradeBlock } from "@/lib/tradeBlock";

/** The admin message with its link: admin work is on the website, never in the app. */
export function AdminWork(): React.JSX.Element {
  const ui = useUi();
  return (
    <>
      <Text style={ui.h3} accessibilityRole="header">
        Admin work is on the website
      </Text>
      <Text style={ui.body}>Approvals, bookings, claims and reports are in the admin pages of the website. This app is for renting, hosting and selling with a member account.</Text>
      <Button label="Open the admin pages" onPress={() => openWeb("/admin")} />
    </>
  );
}

/** Why a person cannot book, list, offer or sell: shown in place of the button. */
export function TradeBlockNotice({ block }: { block: NonNullable<TradeBlock> }): React.JSX.Element {
  return <Notice tone="warning">{block.text}</Notice>;
}

/** A screen that rents, lists or sells: an admin sees the website link, a suspended member the API's message. */
export function TradeBlockGate({ children }: { children: ReactNode }): React.JSX.Element {
  const block = useTradeBlock();
  if (!block) return <>{children}</>;
  return (
    <Screen scroll>
      {block.kind === "admin" ? <AdminWork /> : <TradeBlockNotice block={block} />}
    </Screen>
  );
}
