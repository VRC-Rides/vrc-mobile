import { Tabs } from "expo-router";

import { palette } from "@/theme/tokens";

/**
 * Bottom tab bar for the authenticated app. Icons are emoji glyphs to keep the
 * scaffold dep-free; swap in `@expo/vector-icons` later for a polished UI.
 */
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
        name="browse"
        options={{
          title: "Browse",
          tabBarIcon: ({ color }) => <TabIcon color={color} glyph="🚗" />,
        }}
      />
      <Tabs.Screen
        name="bookings"
        options={{
          title: "Bookings",
          tabBarIcon: ({ color }) => <TabIcon color={color} glyph="📅" />,
        }}
      />
      <Tabs.Screen
        name="account"
        options={{
          title: "Account",
          tabBarIcon: ({ color }) => <TabIcon color={color} glyph="👤" />,
        }}
      />
    </Tabs>
  );
}

import { Text } from "react-native";

function TabIcon({ glyph, color }: { glyph: string; color: string }): JSX.Element {
  return <Text style={{ fontSize: 20, color }}>{glyph}</Text>;
}
