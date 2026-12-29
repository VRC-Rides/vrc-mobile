import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import { Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAuth } from "@/auth/AuthContext";
import { makeStyles, palette, tapSlop, useTokens } from "@/theme/tokens";

type IconName = keyof typeof Ionicons.glyphMap;

const ICONS: Record<string, IconName> = {
  explore: "search-outline",
  trips: "calendar-outline",
  sell: "add-outline",
  inbox: "chatbubble-outline",
  account: "person-outline",
};

/** What the tab navigator hands to a custom tab bar (expo-router 58). */
export interface BarProps {
  state: { index: number; routes: { key: string; name: string }[] };
  descriptors: Record<string, { options: { title?: string; href?: string | null } }>;
  emitter: { emit: (e: { type: "tabPress"; target: string; canPreventDefault: true }) => { defaultPrevented: boolean } };
  navigateToTab: (routeKey: string) => void;
}

const useStyles = makeStyles((t) => ({
  bar: {
    flexDirection: "row",
    backgroundColor: palette.surface,
    borderTopWidth: 1,
    borderTopColor: palette.border,
    paddingTop: t.px(0.5),
  },
  item: { flex: 1, alignItems: "center", gap: t.px(0.2) },
  label: { ...t.typography.tab, textAlign: "center", alignSelf: "stretch" },
  labelOn: { ...t.typography.tabOn, textAlign: "center", alignSelf: "stretch" },
}));

/** The five tabs, sized from the screen: icon, small label, oxblood when active. */
export function TabBar({ state, descriptors, emitter, navigateToTab }: BarProps): React.JSX.Element {
  const styles = useStyles();
  const t = useTokens();
  const insets = useSafeAreaInsets();
  const itemHeight = t.icon + t.px(0.2) + (t.typography.tab.lineHeight ?? 0);
  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, t.px(0.5)) }]}>
      {state.routes.map((route, index) => {
        // A tab with no link (admins have no Trips or Sell) is left out of the bar.
        if (descriptors[route.key]?.options.href === null) return null;
        const focused = state.index === index;
        const color = focused ? palette.primary : palette.textMuted;
        const title = descriptors[route.key]?.options.title ?? route.name;
        return (
          <Pressable
            key={route.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: focused }}
            accessibilityLabel={title}
            style={styles.item}
            hitSlop={{ top: tapSlop(itemHeight), bottom: tapSlop(itemHeight) }}
            onPress={() => {
              const event = emitter.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
              if (!focused && !event.defaultPrevented) navigateToTab(route.key);
            }}
          >
            <Ionicons name={ICONS[route.name] ?? "ellipse-outline"} size={t.icon} color={color} />
            <Text numberOfLines={1} allowFontScaling={false} style={[focused ? styles.labelOn : styles.label, { color }]}>
              {title}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Explore, Trips, Sell, Messages, Account. */
export default function TabsLayout(): React.JSX.Element {
  // An admin has no trips or listings in the app; admin work is on the website.
  const admin = !!useAuth().user?.is_admin;
  return (
    <Tabs
      screenOptions={{ headerShown: false }}
      tabBar={(props) => <TabBar {...props} />}
    >
      <Tabs.Screen name="explore" options={{ title: "Explore" }} />
      <Tabs.Screen name="trips" options={{ title: "Trips", href: admin ? null : undefined }} />
      <Tabs.Screen name="sell" options={{ title: "Sell", href: admin ? null : undefined }} />
      <Tabs.Screen name="inbox" options={{ title: "Messages" }} />
      <Tabs.Screen name="account" options={{ title: "Account" }} />
    </Tabs>
  );
}
