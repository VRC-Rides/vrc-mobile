import { fireEvent, render, screen } from "@testing-library/react-native";
import { FlatList, View } from "react-native";

import type { SaleListing, Vehicle } from "@/api/vrc";
import { CarCard, ListingCard } from "@/components/Cards";

jest.mock("@/auth/AuthContext", () => ({ useAuth: () => ({ user: null }) }));

function car(over: Partial<Vehicle> = {}): Vehicle {
  return {
    id: 7, name: "Mustang", year: 1966, make: "Ford", model: "Mustang", city: "Boise", state: "ID", country: "US",
    transmission: "manual", seats: 4, currency: "USD", daily_rate: "120.00",
    images: [1, 2, 3].map((n) => ({ id: n, url: `http://x/${n}.webp`, position: n })),
    ...over,
  } as Vehicle;
}

test("the arrows step through the photos and the count follows", () => {
  const onPress = jest.fn();
  render(<CarCard car={car()} onPress={onPress} />);
  expect(screen.getByText("1 / 3")).toBeTruthy();
  expect(screen.queryByLabelText("Previous photo")).toBeNull();
  fireEvent.press(screen.getByLabelText("Next photo"));
  expect(screen.getByText("2 / 3")).toBeTruthy();
  fireEvent.press(screen.getByLabelText("Next photo"));
  expect(screen.getByText("3 / 3")).toBeTruthy();
  expect(screen.queryByLabelText("Next photo")).toBeNull();
  fireEvent.press(screen.getByLabelText("Previous photo"));
  expect(screen.getByText("2 / 3")).toBeTruthy();
  expect(onPress).not.toHaveBeenCalled();
});

test("only the photo on screen and the next one are loaded", () => {
  render(<CarCard car={car({ images: [1, 2, 3, 4].map((n) => ({ id: n, url: `http://x/${n}.webp`, position: n })) })} onPress={jest.fn()} />);
  const loaded = () => screen.UNSAFE_getAllByType(require("react-native").Image).map((i: { props: { source: { uri: string } } }) => i.props.source.uri);
  expect(loaded()).toEqual(["http://x/1.webp", "http://x/2.webp"]);
  fireEvent.press(screen.getByLabelText("Next photo"));
  expect(loaded()).toContain("http://x/3.webp");
  expect(loaded()).not.toContain("http://x/4.webp");
});

test("the photo opens the viewer, the name opens the car, closing keeps the list", () => {
  const onPress = jest.fn();
  render(
    <FlatList
      testID="list"
      data={[car(), car({ id: 8 })]}
      keyExtractor={(c) => String(c.id)}
      renderItem={({ item }) => (
        <View>
          <CarCard car={item} onPress={() => onPress(item.id)} />
        </View>
      )}
    />,
  );
  expect(screen.queryByLabelText("Close photos")).toBeNull();
  fireEvent.press(screen.getAllByLabelText("1966 Ford Mustang, photo 1 of 3. Open the photos")[0]);
  expect(screen.getByLabelText("Close photos")).toBeTruthy();
  expect(screen.getByText("View car")).toBeTruthy();
  expect(screen.getByLabelText("Show photo 3")).toBeTruthy();
  expect(onPress).not.toHaveBeenCalled();
  fireEvent.press(screen.getByLabelText("Close photos"));
  expect(screen.queryByLabelText("Close photos")).toBeNull();
  expect(screen.getByTestId("list")).toBeTruthy();
  expect(screen.getAllByText("1966 Ford Mustang")).toHaveLength(2);
  fireEvent.press(screen.getAllByText("1966 Ford Mustang")[1]);
  expect(onPress).toHaveBeenCalledWith(8);
});

test("View car in the viewer opens the car", () => {
  const onPress = jest.fn();
  render(<CarCard car={car()} onPress={onPress} />);
  fireEvent.press(screen.getByLabelText("1966 Ford Mustang, photo 1 of 3. Open the photos"));
  fireEvent.press(screen.getByText("View car"));
  expect(onPress).toHaveBeenCalledTimes(1);
});

test("the card shows name, price, place, gearbox and seats, with a save heart", () => {
  render(<CarCard car={car()} onPress={jest.fn()} />);
  expect(screen.getByText("1966 Ford Mustang")).toBeTruthy();
  expect(screen.getByText("Boise, Idaho")).toBeTruthy();
  expect(screen.getByText("Manual, 4 seats")).toBeTruthy();
  expect(screen.getByLabelText("Save 1966 Ford Mustang")).toBeTruthy();
});

test("a car for sale shows its mileage", () => {
  const l = {
    id: 3, title: "1969 Chevrolet Camaro", city: "Austin", state: "TX", transmission: "automatic", mileage: 61000,
    distance_unit: "mi", asking_price: "30000", currency: "USD", status: "active",
    images: [{ id: 1, url: "http://x/1.webp", position: 1 }],
  } as unknown as SaleListing;
  render(<ListingCard listing={l} onPress={jest.fn()} />);
  expect(screen.getByText("Automatic, 61,000 mi")).toBeTruthy();
  expect(screen.queryByLabelText("Next photo")).toBeNull();
});

test("In Boise for the searched city, miles in the US, kilometers in Canada", () => {
  const boise = { city: "Boise" };
  const toronto = { city: "Toronto" };
  const { rerender } = render(<CarCard car={car({ distance_km: 0 })} place={boise} unit="mi" onPress={jest.fn()} />);
  expect(screen.getByText("In Boise")).toBeTruthy();
  expect(screen.queryByText(/0 km away|0 mi away/)).toBeNull();
  rerender(<CarCard car={car({ city: "Nampa", distance_km: 3 })} place={boise} unit="mi" onPress={jest.fn()} />);
  expect(screen.getByText("In Boise")).toBeTruthy();
  rerender(<CarCard car={car({ city: "Salt Lake City", distance_km: 487 })} place={boise} unit="mi" onPress={jest.fn()} />);
  expect(screen.getByText("Salt Lake City, 303 mi away")).toBeTruthy();
  rerender(<CarCard car={car({ city: "Hamilton", state: "ON", distance_km: 68.4 })} place={toronto} unit="km" onPress={jest.fn()} />);
  expect(screen.getByText("Hamilton, 68 km away")).toBeTruthy();
});

test("swiping the photo row moves to the next photo and updates the count", () => {
  render(<CarCard car={car()} onPress={jest.fn()} />);
  const row = screen.UNSAFE_getByType(FlatList);
  const x = row.props.getItemLayout(null, 1).offset;
  fireEvent(row, "momentumScrollEnd", { nativeEvent: { contentOffset: { x } } });
  expect(screen.getByText("2 / 3")).toBeTruthy();
});

test("one seat reads in the singular", () => {
  render(<CarCard car={car({ seats: 1 })} onPress={jest.fn()} />);
  expect(screen.getByText("Manual, 1 seat")).toBeTruthy();
});
