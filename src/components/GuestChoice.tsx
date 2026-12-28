import { useRouter } from "expo-router";
import { Text } from "react-native";

import { Button } from "@/components/Button";
import { Card, Line, Title, useUi } from "@/components/UI";

/** What a logged-out renter sees after Book now: the car, dates and total, and three ways to go on. */
export function GuestChoice({
  title,
  dates,
  total,
  checkoutPath,
  onBack,
}: {
  title: string;
  dates: string;
  total: string;
  /** The checkout page with the car, dates and package already in it, so every choice keeps them. */
  checkoutPath: string;
  onBack: () => void;
}): React.JSX.Element {
  const ui = useUi();
  const router = useRouter();
  return (
    <>
      <Title>{title}</Title>
      <Card>
        <Line label="Dates" value={dates} />
        <Line label="Total" value={total} strong />
      </Card>
      <Text style={ui.body}>How would you like to book?</Text>
      <Button label="Continue as guest" onPress={() => router.push(checkoutPath as never)} />
      <Button label="Log in" variant="secondary" onPress={() => router.push({ pathname: "/(auth)/login", params: { next: checkoutPath } })} />
      <Button label="Sign up" variant="secondary" onPress={() => router.push({ pathname: "/(auth)/signup", params: { next: checkoutPath } })} />
      <Button label="Back to dates" variant="ghost" onPress={onBack} />
    </>
  );
}
