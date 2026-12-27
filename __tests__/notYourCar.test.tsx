import { render, screen } from "@testing-library/react-native";

import OwnerCarScreen from "../app/car/[id]";
import { resetRouter, setRoute } from "../test-utils/routerMock";

jest.mock("@/auth/AuthContext", () => ({ useAuth: () => ({ user: { id: 1, email: "x@example.com" } }) }));

let mockCar: Record<string, unknown> = {};
jest.mock("@/api/vrc", () => ({
  ...jest.requireActual("@/api/vrc"),
  cars: { mineOne: async () => mockCar },
}));

beforeEach(() => {
  resetRouter();
  setRoute("/car/9", { id: "9" });
});

test("a car the signed-in person does not own shows a plain not-yours state, not an empty checklist", async () => {
  // The public car page has no checklist: only the owner's version does.
  mockCar = { id: 9, year: 1966, make: "Ford", model: "Mustang", images: [], is_listed: true };
  render(<OwnerCarScreen />);
  expect(await screen.findByText("This car is not yours")).toBeTruthy();
  expect(screen.queryByText("Not listed yet.")).toBeNull();
  expect(screen.queryByText("Publish")).toBeNull();
});

test("the owner's own unlisted car still shows its checklist", async () => {
  mockCar = { id: 9, year: 1966, make: "Ford", model: "Mustang", images: [], is_listed: false, checklist: [{ code: "photos", label: "Photos", todo: "Add photos", done: false }] };
  render(<OwnerCarScreen />);
  expect(await screen.findByText("Add photos")).toBeTruthy();
});
