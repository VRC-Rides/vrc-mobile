import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { palette, useTokens } from "@/theme/tokens";

type IconName = keyof typeof Ionicons.glyphMap;

/** Explore, Trips, Sell, Messages, Account. Only Explore and Sell/Account intros are fully public. */
export default function TabsLayout(): JSX.Element {
  const insets = useSafeAreaInsets();
  const t = useTokens();

  function icon(name: IconName) {
    function TabGlyph({ color }: { color: string }): JSX.Element {
      return <Ionicons name={name} size={t.icon} color={color} />;
    }
    return TabGlyph;
  }

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: palette.primary,
        tabBarInactiveTintColor: palette.textMuted,
        tabBarLabelStyle: { ...t.typography.tab, marginTop: t.px(0.1) },
        // The bar is sized from the screen; its small labels keep to their own size so it never outgrows its height.
        tabBarAllowFontScaling: false,
        tabBarStyle: {
          backgroundColor: palette.surface,
          borderTopColor: palette.border,
          borderTopWidth: 1,
          height: t.px(0.5) + t.icon + t.px(0.1) + t.typography.tab.lineHeight + t.px(0.5) + Math.max(insets.bottom, t.px(0.5)),
          paddingTop: t.px(0.5),
          paddingBottom: Math.max(insets.bottom, t.px(0.5)),
        },
        tabBarItemStyle: { paddingVertical: 0 },
      }}
    >
      <Tabs.Screen name="explore" options={{ title: "Explore", tabBarIcon: icon("search-outline") }} />
      <Tabs.Screen name="trips" options={{ title: "Trips", tabBarIcon: icon("calendar-outline") }} />
      <Tabs.Screen name="sell" options={{ title: "Sell", tabBarIcon: icon("add-outline") }} />
      <Tabs.Screen name="inbox" options={{ title: "Messages", tabBarIcon: icon("chatbubble-outline") }} />
      <Tabs.Screen name="account" options={{ title: "Account", tabBarIcon: icon("person-outline") }} />
    </Tabs>
  );
}
