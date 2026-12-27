import { useRouter } from "expo-router";
import { useState } from "react";
import { ScrollView, Text, View } from "react-native";

import { cars, identity, type ReviewRecord } from "@/api/vrc";
import { useAuth } from "@/auth/AuthContext";
import { Button } from "@/components/Button";
import { PageHeader } from "@/components/Chrome";
import { TodoList, useTodo, visibleTodo } from "@/components/TodoList";
import { VerifyBanner } from "@/components/VerifyBanner";
import { ListRow } from "@/components/UI";
import { useLoad } from "@/hooks/useLoad";
import { openWeb } from "@/lib/links";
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
  const { data, error: dataError } = useLoad<{ licence: ReviewRecord | null; owner: ReviewRecord | null; hasCars: boolean }>(async () => {
    const [licence, owner, mine] = await Promise.all([
      identity.myLicence(),
      identity.myVerification(),
      cars.mine().catch(() => []),
    ]);
    return { licence, owner, hasCars: mine.length > 0 };
  }, [user?.id]);
  const todo = useTodo();
  if (!user) return <View />;
  const hasTodo = visibleTodo(todo.items).length > 0;
  const none = todo.loaded && (!!data || !!dataError) && !hasTodo;
  const nothing = user.is_admin
    ? "Nothing needs you right now."
    : data?.hasCars
      ? "Nothing needs you right now. Find a car to rent."
      : "Nothing needs you right now. Find a car to rent, or list yours.";
  const name = `${user.first_name} ${user.last_name}`.trim() || "Your account";
  return (
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.who}>
        <Text style={styles.name}>{name}</Text>
        <Text style={styles.email}>{user.email}</Text>
      </View>
      <VerifyBanner />
      <TodoList items={todo.items} />
      {none ? <Text style={styles.nothing}>{nothing}</Text> : null}
      <View style={[styles.list, hasTodo ? styles.listAfterTodo : null]} testID="account-list">
        <ListRow title="Renting" subtitle="Your trips" onPress={() => router.push("/(tabs)/trips")} />
        <ListRow title="Buying" subtitle="Offers you made" onPress={() => router.push("/offers")} />
        <ListRow title="Saved searches" subtitle="Searches you saved, and their alerts" onPress={() => router.push("/saved-searches" as never)} />
        {data?.hasCars ? (
          <>
            <ListRow title="My cars" subtitle="Cars to rent or sell, and offers received" onPress={() => router.push("/(tabs)/sell")} />
            <ListRow title="Calendar" subtitle="Bookings and blocked days of your cars" onPress={() => router.push("/calendar" as never)} />
            <ListRow title="Payouts" subtitle="Set up in your browser" onPress={() => openWeb("/dashboard/payouts")} />
          </>
        ) : data ? (
          <ListRow title="List your car" subtitle="To rent out or to sell" onPress={() => router.push("/(tabs)/sell")} />
        ) : null}
        <ListRow
          title="Identity"
          subtitle={`License: ${statusText(data?.licence, "not added")}. Owner: ${statusText(data?.owner, "not started")}`}
          onPress={() => router.push("/settings/documents")}
        />
        {user.is_admin ? (
          <ListRow title="Admin work is on the website." subtitle="Open the admin pages in your browser" onPress={() => openWeb("/admin")} />
        ) : null}
        <ListRow title="Settings" subtitle="Notifications, password, your data" onPress={() => router.push("/settings")} />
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
