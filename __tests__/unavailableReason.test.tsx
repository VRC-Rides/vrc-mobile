import { render, screen } from "@testing-library/react-native";

import { UnavailableOptions } from "@/components/UnavailableOptions";

// Live QA app walk, Dec 2026: "Pickup must be in the future." was followed by "No other cars are free at these times".
describe("when the time cannot be booked", () => {
  test("a past pickup time does not talk about other cars", () => {
    render(<UnavailableOptions message="Pickup must be in the future." taken={false} onWindow={jest.fn()} onCar={jest.fn()} />);
    expect(screen.getByText("Pickup must be in the future.")).toBeTruthy();
    expect(screen.queryByText(/No other cars are free/)).toBeNull();
  });

  test("a taken time with nothing else free says so", () => {
    render(<UnavailableOptions message="This car is taken at that time." onWindow={jest.fn()} onCar={jest.fn()} />);
    expect(screen.getByText("No other cars are free at these times close by.")).toBeTruthy();
  });
});
