import { useRouter } from "expo-router";
import { useState } from "react";
import { ScrollView, Text, View } from "react-native";

import { bookings, cars, identity, market, rows, type ReviewRecord } from "@/api/vrc";
import { useAuth } from "@/auth/AuthContext";
import { Button } from "@/components/Button";
import { PageHeader } from "@/components/Chrome";
import { NextTrips } from "@/components/NextTrips";
import { TodoList, useTodo, visibleTodo } from "@/components/TodoList";
import { AdminWork } from "@/components/TradeBlock";
import { VerifyBanner } from "@/components/VerifyBanner";
import { ListRow } from "@/components/UI";
import { useLoad } from "@/hooks/useLoad";
import { openWeb } from "@/lib/links";
import { MENU_PATH, memberMenu } from "@/lib/memberMenu";
import { makeStyles, palette } from "@/theme/tokens";

const useStyles = makeStyles((t) => ({
  root: { flex: 1, backgroundColor: palette.bg },
  content: { paddingHorizontal: t.gutter, paddingBottom: t.spacing.xl, width: "100%", maxWidth: t.px(46), alignSelf: "center" },
  intro: { ...t.typography.body, color: palette.textMuted, marginTop: t.px(0.3), marginBottom: t.px(1.1) },
  buttons: { gap: t.px(0.7) },
  who: { gap: t.px(0.1), paddingBottom: t.px(0.5) },
  name: { ...t.typography.h2, color: palette.text },
  email: { ...t.typography.small, color: palette.textMuted },
  list: { marginTop: t.px(1.4), borderTopWidth: 1, borderTopColor: palette.border },
  // Right under "Needs you now", whose last row already ends in a rule.
  listAfterTodo: { marginTop: 0, borderTopWidth: 0 },
  nothing: { ...t.typography.body, color: palette.textMuted, paddingTop: t.spacing.sm },
  out: { marginTop: t.px(1) },
  groupHead: { ...t.typography.h3, color: palette.text, paddingTop: t.spacing.md },
  cta: { marginTop: t.px(1) },
  admin: { gap: t.spacing.md, paddingTop: t.spacing.md },
}));

function statusText(r: ReviewRecord | null | undefined, none: string): string {
  if (!r) return none;
  return r.status === "approved" ? "Approved" : r.status === "rejected" ? "Not approved" : "Waiting for review";
}

/** Log in or create an account, or: the person's name and the places they manage things. */
export default function AccountTab(): React.JSX.Element {
  const styles = useStyles();
  const { user } = useAuth();
  return (
    <View style={styles.root}>
      <PageHeader title="Account" />
      {user ? <SignedIn /> : <SignedOut />}
    </View>
  );
}

function SignedOut(): React.JSX.Element {
  const styles = useStyles();
  const router = useRouter();
  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.intro}>Log in to book, message owners and manage your cars.</Text>
      <View style={styles.buttons}>
        <Button label="Log in" onPress={() => router.push({ pathname: "/(auth)/login", params: { next: "/(tabs)/account" } })} />
        <Button label="Create an account" variant="secondary" onPress={() => router.push({ pathname: "/(auth)/signup", params: { next: "/(tabs)/account" } })} />
      </View>
      <View style={styles.list}>
        <ListRow title="How renting works" onPress={() => openWeb("/help")} />
        <ListRow title="How selling works" onPress={() => openWeb("/sell-your-car")} />
        <ListRow title="Help" onPress={() => openWeb("/help")} />
        <ListRow title="Contact us" onPress={() => openWeb("/contact")} />
        <ListRow title="Terms and privacy" onPress={() => openWeb("/terms")} />
        <ListRow title="About and credits" subtitle="Place names and locations from GeoNames, CC BY 4.0" onPress={() => openWeb("/about")} />
      </View>
    </ScrollView>
  );
}

function SignedIn(): React.JSX.Element {
  const styles = useStyles();
  const router = useRouter();
  const { user, logout } = useAuth();
  const [signingOut, setSigningOut] = useState(false);
  const { data, error: dataError } = useLoad<{ licence: ReviewRecord | null; hasCars: boolean; hasTrips: boolean; hasListings: boolean; hasOffersMade: boolean }>(async () => {
    if (user?.is_admin) return { licence: null, hasCars: false, hasTrips: false, hasListings: false, hasOffersMade: false };
    const [licence, mine, trips, listings, made] = await Promise.all([
      identity.myLicence().catch(() => null),
      cars.mine().catch(() => []),
      bookings.list({ as: "renter" }).catch(() => []),
      market.mine().catch(() => []),
      Promise.resolve().then(() => market.myOffers("buyer")).catch(() => []),
    ]);
    return { licence, hasCars: mine.length > 0, hasTrips: rows(trips).length > 0, hasListings: listings.length > 0, hasOffersMade: rows(made).length > 0 };
  }, [user?.id]);
  const todo = useTodo();
  if (!user) return <View />;
  const hasTodo = visibleTodo(todo.items).length > 0;
  const none = todo.loaded && (!!data || !!dataError) && !hasTodo;
  const name = `${user.first_name} ${user.last_name}`.trim() || "Your account";
  const menu = memberMenu({
    isAdmin: user.is_admin,
    isOwner: !!user.is_owner || !!data?.hasCars,
    hasTrips: !!data?.hasTrips,
    hasListings: !!data?.hasListings,
    hasOffersMade: !!data?.hasOffersMade,
  });
  const open = (key: keyof typeof MENU_PATH): void => router.push(MENU_PATH[key] as never);
  const subtitle = (key: string): string | undefined =>
    key === "license" ? statusText(data?.licence, "Not added") : key === "saved" ? "Searches you saved, and their alerts" : undefined;
  return (
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.who}>
        <Text style={styles.name}>{name}</Text>
        <Text style={styles.email}>{user.email}</Text>
      </View>
      {user.is_admin ? (
        <View style={styles.admin}>
          <AdminWork />
        </View>
      ) : (
        <>
          <VerifyBanner />
          <TodoList items={todo.items} />
          {none ? <Text style={styles.nothing}>Nothing needs you right now.</Text> : null}
          <NextTrips />
        </>
      )}
      <View style={[styles.list, hasTodo ? styles.listAfterTodo : null]} testID="account-list">
        {menu.groups.map((g) => (
          <View key={g.title}>
            {menu.groups.length > 1 ? (
              <Text style={styles.groupHead} accessibilityRole="header">
                {g.title}
              </Text>
            ) : null}
            {g.items.map((i) => (
              <ListRow key={i.key} title={i.label} subtitle={subtitle(i.key)} onPress={() => open(i.key)} />
            ))}
          </View>
        ))}
        {menu.cta ? (
          <View style={styles.cta}>
            <Button label={menu.cta.label} variant="secondary" onPress={() => open(menu.cta!.key)} />
          </View>
        ) : null}
        <ListRow title="Help" onPress={() => openWeb("/help")} />
        <ListRow title="Terms and privacy" onPress={() => openWeb("/terms")} />
        <ListRow title="About and credits" subtitle="Place names and locations from GeoNames, CC BY 4.0" onPress={() => openWeb("/about")} />
      </View>
      <View style={styles.out}>
        <Button
          label="Log out"
          variant="ghost"
          loading={signingOut}
          onPress={async () => {
            setSigningOut(true);
            await logout();
            router.replace("/");
          }}
        />
      </View>
    </ScrollView>
  );
}
