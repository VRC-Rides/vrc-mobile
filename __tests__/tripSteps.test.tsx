import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { Alert } from "react-native";

import { ApiError } from "@/api/client";
import { ChecksPanel } from "@/components/TripSteps";
import { FUEL_CHOICES, missingText, recordProblem } from "@/lib/tripSteps";
import { resetRouter } from "../test-utils/routerMock";

const mockAdd = jest.fn();
const mockAccept = jest.fn();
const mockCorrect = jest.fn();
const mockPick = jest.fn();
jest.mock("@/api/vrc", () => ({
  ...jest.requireActual("@/api/vrc"),
  bookings: {
    addCheck: (...a: unknown[]) => mockAdd(...a),
    acceptDifference: (...a: unknown[]) => mockAccept(...a),
    correctReading: (...a: unknown[]) => mockCorrect(...a),
  },
}));
jest.mock("@/lib/upload", () => ({
  ...jest.requireActual("@/lib/upload"),
  pickPhoto: (...a: unknown[]) => mockPick(...a),
}));
jest.mock("@/auth/storage", () => ({ getAccessToken: jest.fn(async () => "tok") }));

const NEED = { car: 2, odometer: 1 };
const rec = (over: Record<string, unknown> = {}) => ({
  id: 5, odometer: 41200, fuel_level: 50, confirms_other: false, original_odometer: null, correction_note: "",
  difference_accepted: false, created_at: "2031-03-10T16:00:00Z", photos: [{ id: 9, kind: "car" }], ...over,
});
const step = (over: Record<string, unknown> = {}) => ({ renter: null, owner: null, differ: false, missing: [], open: false, ...over });
const booking = (over: Record<string, unknown> = {}, steps: Record<string, unknown> = {}) =>
  ({
    id: 12, status: "confirmed", viewer_role: "renter", is_guest: false,
    trip_steps: {
      pickup: { ...step({ open: true, missing: ["renter", "owner"] }), opens_at: "2031-03-09T16:00:00Z", opens_text: "Mar 9, 2031, 10:00 AM, Mountain time" },
      return: { ...step(), early: false },
      photos_needed: NEED,
      ...steps,
    },
    ...over,
  }) as never;
const photo = (n: number) => ({ uri: `file:///p${n}.jpg`, name: `p${n}.jpg`, type: "image/jpeg" });

beforeEach(() => {
  resetRouter();
  [mockAdd, mockAccept, mockCorrect, mockPick].forEach((m) => m.mockReset());
  mockAdd.mockResolvedValue({});
  mockAccept.mockResolvedValue({});
  mockCorrect.mockResolvedValue({});
  let n = 0;
  mockPick.mockImplementation(async () => photo(++n));
  jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
});
afterEach(() => jest.restoreAllMocks());

describe("the record rules", () => {
  test("the fuel level has no preselected value and must be chosen", () => {
    expect(FUEL_CHOICES.map((f) => f.label)).toEqual(["Empty", "1/8", "1/4", "3/8", "1/2", "5/8", "3/4", "7/8", "Full"]);
    expect(recordProblem({ mileage: "1200", fuel: "", cars: 2, dials: 1 }, NEED)).toBe("Choose the fuel level.");
  });
  test("both photo kinds are required, in the numbers the API asks for", () => {
    expect(recordProblem({ mileage: "1200", fuel: "50", cars: 1, dials: 1 }, NEED)).toBe("Add at least 2 photos of the car.");
    expect(recordProblem({ mileage: "1200", fuel: "50", cars: 2, dials: 0 }, NEED)).toBe("Add at least 1 photo of the mileage reading.");
    expect(recordProblem({ mileage: "", fuel: "50", cars: 2, dials: 1 }, NEED)).toBe("Enter the mileage.");
    expect(recordProblem({ mileage: "1200", fuel: "50", cars: 2, dials: 1 }, NEED)).toBeNull();
  });
  test("what is missing is said for the person looking", () => {
    const both = { renter: null, owner: null };
    expect(missingText("renter", "renter", "pickup", both)).toBe("Waiting for you to record the pickup.");
    expect(missingText("owner", "renter", "pickup", both)).toBe("Waiting for the owner to record the pickup.");
    expect(missingText("owner", "renter", "pickup", { renter: rec() as never, owner: null })).toBe("Waiting for the owner to confirm the pickup.");
    expect(missingText("owner_accepts_difference", "renter", "return", both)).toBe("The readings differ. Waiting for the owner to accept them.");
    expect(missingText("deposit", "owner", "pickup", both)).toBe("Deposit not held yet. The trip cannot start.");
  });
});

describe("the pickup", () => {
  test("before it opens it says when", () => {
    render(<ChecksPanel b={booking({}, { pickup: { ...step(), opens_at: "x", opens_text: "Mar 9, 2031, 10:00 AM, Mountain time" } })} onDone={jest.fn()} />);
    expect(screen.getByText("Pickup check opens at Mar 9, 2031, 10:00 AM, Mountain time.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Record the pickup" })).toBeNull();
  });

  test("nothing is sent until the fuel level and both kinds of photo are in; then it sends them with their kinds", async () => {
    const done = jest.fn();
    render(<ChecksPanel b={booking()} onDone={done} />);
    fireEvent.changeText(screen.getByLabelText("Mileage"), "41200");
    fireEvent.press(screen.getByRole("button", { name: "Record the pickup" }));
    expect(await screen.findByText("Choose the fuel level.")).toBeTruthy();
    fireEvent.press(screen.getByRole("button", { name: "1/2" }));
    fireEvent.press(screen.getByRole("button", { name: "Record the pickup" }));
    expect(await screen.findByText("Add at least 2 photos of the car.")).toBeTruthy();
    fireEvent.press(screen.getByLabelText("Photos of the car: camera"));
    await screen.findByText("p1.jpg");
    fireEvent.press(screen.getByLabelText("Photos of the car: library"));
    await screen.findByText("p2.jpg");
    fireEvent.press(screen.getByRole("button", { name: "Record the pickup" }));
    expect(await screen.findByText("Add at least 1 photo of the mileage reading.")).toBeTruthy();
    expect(mockAdd).not.toHaveBeenCalled();
    fireEvent.press(screen.getByLabelText("Photo of the mileage reading: camera"));
    await screen.findByText("p3.jpg");
    fireEvent.press(screen.getByRole("button", { name: "Record the pickup" }));
    await waitFor(() => expect(mockAdd).toHaveBeenCalledTimes(1));
    const [id, fd] = mockAdd.mock.calls[0] as [number, FormData];
    expect(id).toBe(12);
    expect(fd.get("kind")).toBe("check_in");
    expect(fd.get("odometer")).toBe("41200");
    expect(fd.get("fuel_level")).toBe("50");
    expect(fd.getAll("photos")).toHaveLength(3);
    expect(fd.getAll("photo_kinds")).toEqual(["car", "car", "odometer"]);
    await waitFor(() => expect(done).toHaveBeenCalled());
  });

  test("both sides' records are side by side with their photos, and the other side's can be confirmed", async () => {
    const b = booking({}, { pickup: { ...step({ open: true, owner: rec(), missing: ["renter"] }), opens_at: "x", opens_text: "x" } });
    render(<ChecksPanel b={b} onDone={jest.fn()} />);
    expect(screen.getByTestId("side-owner")).toBeTruthy();
    expect(screen.getByTestId("side-renter")).toBeTruthy();
    expect(screen.getByText("Waiting for you to record the pickup.")).toBeTruthy();
    const img = await screen.findByLabelText("Owner photo 1");
    expect(img.props.source.uri).toMatch(/\/api\/trip-photos\/check\/9\/$/);
    expect(img.props.source.headers).toEqual(expect.objectContaining({ Authorization: "Bearer tok" }));
    fireEvent.press(screen.getByRole("button", { name: "Confirm these readings" }));
    await waitFor(() => expect(mockAdd).toHaveBeenCalled());
    const fd = mockAdd.mock.calls[0][1] as FormData;
    expect(fd.get("confirm")).toBe("true");
    expect(fd.get("kind")).toBe("check_in");
  });

  test("differing readings: the person accepts the difference", async () => {
    const b = booking({}, { pickup: { ...step({ open: true, renter: rec(), owner: rec({ id: 6, odometer: 41300 }), differ: true, missing: ["renter_accepts_difference", "owner_accepts_difference"] }), opens_at: "x", opens_text: "x" } });
    render(<ChecksPanel b={b} onDone={jest.fn()} />);
    expect(screen.getByText("The readings differ. Waiting for you to accept them.")).toBeTruthy();
    fireEvent.press(screen.getByRole("button", { name: "The readings differ, accept" }));
    await waitFor(() => expect(mockAccept).toHaveBeenCalledWith(12, "check_in"));
  });

  test("the mileage can be corrected with a note", async () => {
    const b = booking({}, { pickup: { ...step({ open: true, renter: rec(), missing: ["owner"] }), opens_at: "x", opens_text: "x" } });
    render(<ChecksPanel b={b} onDone={jest.fn()} />);
    fireEvent.press(screen.getByRole("button", { name: "Correct the mileage" }));
    fireEvent.press(screen.getByRole("button", { name: "Save the correction" }));
    expect(await screen.findByText("Enter the right mileage.")).toBeTruthy();
    fireEvent.changeText(screen.getByLabelText("Right mileage"), "41250");
    fireEvent.press(screen.getByRole("button", { name: "Save the correction" }));
    expect(await screen.findByText("Say why it is corrected.")).toBeTruthy();
    fireEvent.changeText(screen.getByLabelText("Why it is corrected"), "Misread the dial");
    fireEvent.press(screen.getByRole("button", { name: "Save the correction" }));
    await waitFor(() => expect(mockCorrect).toHaveBeenCalledWith(12, 5, 41250, "Misread the dial"));
  });
});

describe("the return", () => {
  const returning = booking(
    { status: "in_progress" },
    { pickup: { ...step({ renter: rec(), owner: rec() }), opens_at: "x", opens_text: "x" }, return: { ...step({ open: true, missing: ["renter", "owner"] }), early: true } },
  );

  test("an early_return answer opens a dialog and the record is sent again with early_return_ok", async () => {
    mockAdd.mockRejectedValueOnce(new ApiError(400, "x", ["early_return: The car is being returned before the planned return time. Confirm to continue."]));
    render(<ChecksPanel b={returning} onDone={jest.fn()} />);
    fireEvent.changeText(screen.getByLabelText("Mileage"), "41500");
    fireEvent.press(screen.getByRole("button", { name: "Full" }));
    for (const label of ["Photos of the car: camera", "Photos of the car: camera", "Photo of the mileage reading: camera"]) {
      fireEvent.press(screen.getByLabelText(label));
      await waitFor(() => expect(mockPick).toHaveBeenCalled());
    }
    await waitFor(() => expect(screen.getAllByText(/^p\d\.jpg$/)).toHaveLength(3));
    fireEvent.press(screen.getByRole("button", { name: "Record the return" }));
    await waitFor(() => expect(Alert.alert).toHaveBeenCalled());
    const [title, message, buttons] = (Alert.alert as jest.Mock).mock.calls[0] as [string, string, { text: string; onPress?: () => void }[]];
    expect(title).toBe("Return the car early");
    expect(message).toBe("The car is being returned before the planned return time. Confirm to continue.");
    expect(mockAdd).toHaveBeenCalledTimes(1);
    buttons.find((x) => x.text === "Confirm early return")!.onPress!();
    await waitFor(() => expect(mockAdd).toHaveBeenCalledTimes(2));
    const fd = mockAdd.mock.calls[1][1] as FormData;
    expect(fd.get("early_return_ok")).toBe("true");
    expect(fd.get("kind")).toBe("check_out");
    expect(fd.getAll("photo_kinds")).toEqual(["car", "car", "odometer"]);
  });

  test("before the trip starts the return says it is not open yet", () => {
    render(<ChecksPanel b={booking({ status: "confirmed" }, { return: { ...step(), early: false } })} onDone={jest.fn()} />);
    expect(screen.queryByText("The return check opens once the trip has started.")).toBeNull();
  });
});

test("a booking without trip steps shows nothing", () => {
  render(<ChecksPanel b={{ id: 1, status: "requested", trip_steps: null } as never} onDone={jest.fn()} />);
  expect(screen.queryByText("Pickup and return")).toBeNull();
});
