import { Tabs } from "expo-router";
import { Text } from "react-native";

import { palette } from "@/theme/tokens";

function TabIcon({ glyph, color }: { glyph: string; color: string }): JSX.Element {
  return <Text style={{ fontSize: 20, color }}>{glyph}</Text>;
}

/** Explore is public; the other tabs ask for a login (see AuthContext). */
export default function TabsLayout(): JSX.Element {
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: palette.headerBg },
        headerTintColor: palette.headerFg,
        tabBarActiveTintColor: palette.primary,
        tabBarInactiveTintColor: palette.textMuted,
        tabBarStyle: { backgroundColor: palette.surface, borderTopColor: palette.border },
      }}
    >
      <Tabs.Screen
        name="explore"
        options={{ title: "Explore", tabBarIcon: ({ color }) => <TabIcon color={color} glyph="🚗" /> }}
      />
      <Tabs.Screen
        name="trips"
        options={{ title: "Trips", tabBarIcon: ({ color }) => <TabIcon color={color} glyph="📅" /> }}
      />
      <Tabs.Screen
        name="market"
        options={{ title: "Buy & sell", tabBarIcon: ({ color }) => <TabIcon color={color} glyph="🏷️" /> }}
      />
      <Tabs.Screen
        name="inbox"
        options={{ title: "Messages", tabBarIcon: ({ color }) => <TabIcon color={color} glyph="💬" /> }}
      />
      <Tabs.Screen
        name="account"
        options={{ title: "Account", tabBarIcon: ({ color }) => <TabIcon color={color} glyph="👤" /> }}
      />
    </Tabs>
  );
}
