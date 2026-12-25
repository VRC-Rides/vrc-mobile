import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";

import { useSafeAreaInsets } from "react-native-safe-area-context";

import { fonts, palette } from "@/theme/tokens";

type IconName = keyof typeof Ionicons.glyphMap;

function icon(name: IconName) {
  function TabGlyph({ color }: { color: string }): JSX.Element {
    return <Ionicons name={name} size={24} color={color} />;
  }
  return TabGlyph;
}

/** Explore is public; the other tabs ask for a login (see AuthContext). */
export default function TabsLayout(): JSX.Element {
  const insets = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: palette.headerBg },
        headerTintColor: palette.headerFg,
        headerTitleStyle: { fontFamily: fonts.semibold },
        headerShadowVisible: false,
        tabBarActiveTintColor: palette.primary,
        tabBarInactiveTintColor: palette.textMuted,
        // Tiny chrome: the label stays at a fixed size so the bar never outgrows its height.
        tabBarLabelStyle: { fontFamily: fonts.medium, fontSize: 12, lineHeight: 16 },
        tabBarAllowFontScaling: false,
        tabBarStyle: {
          backgroundColor: palette.surface,
          borderTopColor: palette.border,
          height: 64 + insets.bottom,
          paddingTop: 6,
          paddingBottom: 6 + insets.bottom,
        },
      }}
    >
      <Tabs.Screen name="explore" options={{ title: "Explore", tabBarIcon: icon("search-outline") }} />
      <Tabs.Screen name="trips" options={{ title: "Trips", tabBarIcon: icon("calendar-outline") }} />
      <Tabs.Screen name="market" options={{ title: "Buy & sell", tabBarIcon: icon("pricetag-outline") }} />
      <Tabs.Screen name="inbox" options={{ title: "Messages", tabBarIcon: icon("chatbubble-outline") }} />
      <Tabs.Screen name="account" options={{ title: "Account", tabBarIcon: icon("person-outline") }} />
    </Tabs>
  );
}
