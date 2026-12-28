import { Text } from "react-native";

import { Card, Notice, useUi } from "@/components/UI";
import { WEB_BASE_URL } from "@/lib/links";

export const QA_TRIP_LINK_NOTE = "Test site: most emails stay in the test mailbox, so here is the private link the guest gets by email.";

/** QA only: the private trip link, shown on screen because no email is sent. Keep it private. */
export function QaTripLink({ link }: { link: string }): React.JSX.Element {
  const ui = useUi();
  const full = link.startsWith("http") ? link : `${WEB_BASE_URL}${link}`;
  return (
    <Card>
      <Notice tone="warning">{QA_TRIP_LINK_NOTE}</Notice>
      <Text style={ui.body} selectable accessibilityLabel="Private trip link">
        {full}
      </Text>
    </Card>
  );
}
