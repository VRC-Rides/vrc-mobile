import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import { ChecksPanel } from "@/components/TripActions";
import { appendFile, buildForm } from "@/lib/upload";

// The app's fetch (expo/fetch) cannot send React Native's {uri, name, type} file objects: it throws
// "Unsupported FormDataPart implementation". It sends parts that have bytes(), name and type.
jest.mock("expo-file-system", () => ({
  File: class {
    bytes = async () => new Uint8Array([1, 2, 3]);
  },
}));

const mockLibrary = jest.fn();
const mockAdd = jest.fn();
jest.mock("expo-image-picker", () => ({
  requestCameraPermissionsAsync: jest.fn(async () => ({ granted: true })),
  launchCameraAsync: jest.fn(),
  launchImageLibraryAsync: (...a: unknown[]) => mockLibrary(...a),
}));
jest.mock("@/api/vrc", () => ({
  ...jest.requireActual("@/api/vrc"),
  bookings: { checks: jest.fn(async () => []), addCheck: (...a: unknown[]) => mockAdd(...a) },
}));

// Record the parts as they are given (jest's FormData would turn an object into the text "[object Object]").
class RecordingFormData {
  _parts: [string, unknown][] = [];
  append(key: string, value: unknown): void {
    this._parts.push([key, value]);
  }
}
beforeAll(() => {
  (globalThis as unknown as { FormData: unknown }).FormData = RecordingFormData;
});

type Part = { name: string; type: string; bytes: () => Promise<Uint8Array>; uri?: string };

function partOf(fd: FormData, key: string): Part {
  const part = (fd as unknown as { _parts: [string, Part][] })._parts.find(([k]) => k === key)![1];
  return part;
}

async function expectSendable(part: Part, name: string, type: string): Promise<void> {
  expect(typeof part.bytes).toBe("function");
  expect(part.name).toBe(name);
  expect(part.type).toBe(type);
  expect(Array.from(await part.bytes())).toEqual([1, 2, 3]);
}

test("appendFile and buildForm add files the app's fetch can send", async () => {
  const fd = new FormData();
  appendFile(fd, "image", { uri: "file:///c/a.jpg", name: "a.jpg", type: "image/jpeg" });
  await expectSendable(partOf(fd, "image"), "a.jpg", "image/jpeg");
  const form = buildForm({ x: "1" }, { doc: { uri: "file:///c/b.pdf", name: "b.pdf", type: "application/pdf" } });
  await expectSendable(partOf(form, "doc"), "b.pdf", "application/pdf");
});

test("check-in photos are sent as parts the app's fetch can send", async () => {
  mockAdd.mockResolvedValue({});
  mockLibrary.mockResolvedValue({ canceled: false, assets: [{ uri: "file:///c/one.jpg", fileName: "one.jpg", mimeType: "image/jpeg" }] });
  render(<ChecksPanel b={{ id: 9, status: "confirmed", viewer_role: "renter" } as never} onDone={jest.fn()} />);
  fireEvent.press(await screen.findByRole("button", { name: /Add photos/ }));
  await waitFor(() => expect(screen.getByText("Add photos (1)")).toBeTruthy());
  fireEvent.changeText(screen.getByLabelText("Odometer reading"), "1200");
  fireEvent.press(screen.getByRole("button", { name: "Check in" }));
  await waitFor(() => expect(mockAdd).toHaveBeenCalled());
  await expectSendable(partOf(mockAdd.mock.calls[0][1], "photos"), "one.jpg", "image/jpeg");
});
