jest.mock("expo-router", () => {
  const { router, route } = require("./test-utils/routerMock");
  return {
    useRouter: () => router,
    usePathname: () => route.pathname,
    useSegments: () => route.segments,
    useLocalSearchParams: () => route.params,
    useGlobalSearchParams: () => route.params,
    useFocusEffect: () => undefined,
    Link: ({ children }: { children: unknown }) => children,
  };
});

jest.mock("react-native-safe-area-context", () => require("react-native-safe-area-context/jest/mock").default);

jest.mock("@/components/DateField", () => {
  const { Pressable, Text } = require("react-native");
  return {
    // A test taps the field with { date: "YYYY-MM-DD" } to pick that day.
    DateField: ({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) => (
      <Pressable testID={`date-${label}`} onPress={(e: { date: string }) => onChange(e.date)}>
        <Text>{`${label} ${value}`}</Text>
      </Pressable>
    ),
  };
});
