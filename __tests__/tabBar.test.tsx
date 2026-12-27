import { fireEvent, render, screen } from "@testing-library/react-native";

import { TabBar } from "../app/(tabs)/_layout";

jest.mock("react-native-safe-area-context", () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));

const routes = [
  { key: "explore-1", name: "explore" },
  { key: "trips-2", name: "trips" },
];
const descriptors = {
  "explore-1": { options: { title: "Explore" } },
  "trips-2": { options: { title: "Trips" } },
};

// expo-router 58 gives a custom tab bar an emitter and navigateToTab, not a navigation object.
test("pressing another tab sends tabPress and then moves to that tab", () => {
  const emitter = { emit: jest.fn(() => ({ defaultPrevented: false })) };
  const navigateToTab = jest.fn();
  render(<TabBar state={{ index: 0, routes }} descriptors={descriptors} emitter={emitter} navigateToTab={navigateToTab} />);
  fireEvent.press(screen.getByRole("tab", { name: "Trips" }));
  expect(emitter.emit).toHaveBeenCalledWith({ type: "tabPress", target: "trips-2", canPreventDefault: true });
  expect(navigateToTab).toHaveBeenCalledWith("trips-2");
});

test("a tab press that something cancels does not move", () => {
  const emitter = { emit: jest.fn(() => ({ defaultPrevented: true })) };
  const navigateToTab = jest.fn();
  render(<TabBar state={{ index: 0, routes }} descriptors={descriptors} emitter={emitter} navigateToTab={navigateToTab} />);
  fireEvent.press(screen.getByRole("tab", { name: "Trips" }));
  expect(navigateToTab).not.toHaveBeenCalled();
});
