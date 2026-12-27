import { render, screen } from "@testing-library/react-native";
import { Text } from "react-native";

import { DetailShell } from "@/components/DetailShell";
import { PhotoViewer } from "@/components/PhotoViewer";

jest.mock("expo-status-bar", () => {
  const { Text: T } = require("react-native");
  return { StatusBar: ({ style }: { style: string }) => <T testID="status-bar">{style}</T> };
});

test("the car page shows a light status bar over its photo", () => {
  render(
    <DetailShell photos={[]} label="Falcon" saved={false} onToggleSave={jest.fn()} footer={null}>
      <Text>body</Text>
    </DetailShell>,
  );
  expect(screen.getByTestId("status-bar").children).toEqual(["light"]);
});

test("the full-screen photo viewer shows a light status bar", () => {
  render(<PhotoViewer visible photos={["http://x/a.jpg"]} title="Falcon" onClose={jest.fn()} />);
  expect(screen.getByTestId("status-bar").children).toEqual(["light"]);
});
