import { fireEvent, render, screen } from "@testing-library/react-native";

import VehicleScreen from "../app/vehicle/[id]";
import { resetRouter, setRoute } from "../test-utils/routerMock";

jest.mock("@/api/vrc", () => ({
  ...jest.requireActual("@/api/vrc"),
  cars: {
    get: async () => ({
      id: 7, year: 1977, make: "Chevrolet", model: "Caprice", daily_rate: "80", currency: "USD", drive_mode: "self_drive",
      min_renter_age: 25, photos: [], cancellation_policy: "flexible", description: "", features: [],
    }),
  },
}));
jest.mock("@/auth/AuthContext", () => ({ useAuth: () => ({ user: null }) }));
jest.mock("@/hooks/useSaved", () => ({ useSaved: () => ({ isSaved: () => false, toggle: jest.fn() }) }));

beforeEach(resetRouter);

test("the car page says Self-drive, with a hyphen, like the website", async () => {
  setRoute("/vehicle/7", { id: "7" });
  render(<VehicleScreen />);
  fireEvent.press(await screen.findByText("Deposit and refunds"));
  expect(await screen.findByText(/Self-drive\./)).toBeTruthy();
});
