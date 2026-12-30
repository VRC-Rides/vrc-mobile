import { fireEvent, render, screen } from "@testing-library/react-native";

import { PrivatePhotos } from "@/components/PrivatePhotos";

jest.mock("@/api/client", () => ({
  ...jest.requireActual("@/api/client"),
  fileHeaders: async () => ({ Authorization: "Bearer test" }),
}));

const urls = ["https://api.example/api/trip-photos/check/1/", "https://api.example/api/trip-photos/check/2/"];

test("previews open in a viewer on the same screen with next, previous, zoom and close", async () => {
  render(<PrivatePhotos urls={urls} label="Pickup photo" />);
  fireEvent.press(await screen.findByRole("imagebutton", { name: "Open Pickup photo 2" }));
  expect(await screen.findByText("2 / 2")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Next photo" })).toBeNull();
  fireEvent.press(screen.getByRole("button", { name: "Previous photo" }));
  expect(await screen.findByText("1 / 2")).toBeTruthy();
  fireEvent.press(screen.getByRole("button", { name: "Next photo" }));
  expect(await screen.findByText("2 / 2")).toBeTruthy();
  const out = screen.getByRole("button", { name: "Zoom out" });
  expect(out.props.accessibilityState?.disabled ?? out.props.disabled).toBeTruthy();
  fireEvent.press(screen.getByRole("button", { name: "Zoom in" }));
  expect(screen.getByRole("button", { name: "Zoom out" }).props.accessibilityState?.disabled).toBeFalsy();
  fireEvent.press(screen.getByRole("button", { name: "Close photos" }));
  expect(screen.queryByText("2 / 2")).toBeNull();
});

test("the pictures are asked for with the signed-in token", async () => {
  render(<PrivatePhotos urls={urls} label="Pickup photo" />);
  const image = await screen.findByLabelText("Pickup photo 1");
  expect(image.props.source).toEqual({ uri: urls[0], headers: { Authorization: "Bearer test" } });
});
