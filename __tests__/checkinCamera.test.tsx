import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import { ChecksPanel } from "@/components/TripActions";

const mockCamera = jest.fn();
const mockLibrary = jest.fn();
const mockAdd = jest.fn();
jest.mock("expo-image-picker", () => ({
  requestCameraPermissionsAsync: jest.fn(async () => ({ granted: true })),
  launchCameraAsync: (...a: unknown[]) => mockCamera(...a),
  launchImageLibraryAsync: (...a: unknown[]) => mockLibrary(...a),
}));
jest.mock("@/api/vrc", () => ({
  ...jest.requireActual("@/api/vrc"),
  bookings: { checks: jest.fn(async () => []), addCheck: (...a: unknown[]) => mockAdd(...a) },
}));

const booking = { id: 9, status: "confirmed", viewer_role: "renter" } as never;

beforeEach(() => {
  mockCamera.mockReset();
  mockLibrary.mockReset();
  mockAdd.mockReset().mockResolvedValue({});
});

test("check-in photos can be taken with the camera as well as chosen from the library", async () => {
  mockCamera.mockResolvedValue({ canceled: false, assets: [{ uri: "file:///c/one.jpg", fileName: "one.jpg", mimeType: "image/jpeg" }] });
  render(<ChecksPanel b={booking} onDone={jest.fn()} />);
  const take = await screen.findByRole("button", { name: "Take a photo" });
  fireEvent.press(take);
  await waitFor(() => expect(screen.getByText("Add photos (1)")).toBeTruthy());
  expect(mockCamera).toHaveBeenCalledTimes(1);
  expect(mockLibrary).not.toHaveBeenCalled();

  fireEvent.changeText(screen.getByLabelText("Odometer reading"), "1200");
  fireEvent.press(screen.getByRole("button", { name: "Check in" }));
  await waitFor(() => expect(mockAdd).toHaveBeenCalledTimes(1));
});

test("the check-out form starts empty after a check-in, not with the check-in reading", async () => {
  const { rerender } = render(<ChecksPanel b={booking} onDone={jest.fn()} />);
  fireEvent.changeText(await screen.findByLabelText("Odometer reading"), "1200");
  rerender(<ChecksPanel b={{ id: 9, status: "in_progress", viewer_role: "renter" } as never} onDone={jest.fn()} />);
  await waitFor(() => expect(screen.getByRole("button", { name: "Check out" })).toBeTruthy());
  expect(screen.getByLabelText("Odometer reading").props.value).toBe("");
});
