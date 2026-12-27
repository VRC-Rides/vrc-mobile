import { Redirect } from "expo-router";

/** No welcome screen: the app opens on Explore, logged in or not. */
export default function Index(): React.JSX.Element {
  return <Redirect href="/(tabs)/explore" />;
}
