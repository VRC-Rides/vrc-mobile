import { useIsFocused } from "expo-router";
import { StatusBar } from "expo-status-bar";

/** Light clock and icons for a screen whose top is a dark photo. Only while the screen is the one in front. */
export function LightStatusBar(): React.JSX.Element | null {
  const focused = useIsFocused();
  return focused ? <StatusBar style="light" /> : null;
}
