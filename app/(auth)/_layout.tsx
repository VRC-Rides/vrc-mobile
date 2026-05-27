import { Stack } from "expo-router";

import { palette } from "@/theme/tokens";

export default function AuthLayout(): JSX.Element {
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: palette.headerBg },
        headerTintColor: palette.headerFg,
        contentStyle: { backgroundColor: palette.bg },
      }}
    />
  );
}
