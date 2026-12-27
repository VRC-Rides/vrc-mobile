jest.mock("expo-router", () => {
  const { router, route } = require("./test-utils/routerMock");
  return {
    useRouter: () => router,
    usePathname: () => route.pathname,
    useSegments: () => route.segments,
    useLocalSearchParams: () => route.params,
    useGlobalSearchParams: () => route.params,
    useFocusEffect: () => undefined,
    useIsFocused: () => true,
    Link: ({ children }: { children: unknown }) => children,
    Stack: { Screen: () => null },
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

jest.mock("@/components/DateRangeFields", () => {
  const { View, Pressable, Text } = require("react-native");
  return {
    // A test taps Pickup or Return with { date: "YYYY-MM-DD" } to pick that day.
    DateRangeFields: ({ start, end, onChange }: { start: string; end: string; onChange: (s: string, e: string) => void }) => (
      <View>
        <Pressable testID="date-Pickup" onPress={(e: { date: string }) => onChange(e.date, end)}>
          <Text>{`Pickup ${start}`}</Text>
        </Pressable>
        <Pressable testID="date-Return" onPress={(e: { date: string }) => onChange(start, e.date)}>
          <Text>{`Return ${end}`}</Text>
        </Pressable>
      </View>
    ),
  };
});

// Icons need the font loader, which is not there in tests.
jest.mock("@expo/vector-icons", () => ({ Ionicons: () => null }));
