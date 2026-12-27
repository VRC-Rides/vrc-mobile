import { Stack } from "expo-router";

import { StackHeader } from "@/components/Chrome";
import { palette } from "@/theme/tokens";

export default function AuthLayout(): React.JSX.Element {
  return (
    <Stack
      screenOptions={{
        header: ({ options, back }) => (
          <StackHeader title={typeof options.title === "string" ? options.title : undefined} canGoBack={!!back} />
        ),
        contentStyle: { backgroundColor: palette.bg },
      }}
    >
      <Stack.Screen name="login" options={{ title: "Log in" }} />
      <Stack.Screen name="signup" options={{ title: "Create an account" }} />
      <Stack.Screen name="forgot-password" options={{ title: "Reset password" }} />
      <Stack.Screen name="reset-password" options={{ title: "New password" }} />
    </Stack>
  );
}
