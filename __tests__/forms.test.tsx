import { act, fireEvent, render, renderHook, screen } from "@testing-library/react-native";
import type { ReactNode } from "react";

import { ApiError } from "@/api/client";
import { CarForm, EMPTY_CAR, validateCar } from "@/components/CarForm";
import { OfferCard } from "@/components/OfferCard";
import { EMPTY_SALE, SaleForm, validateSale } from "@/components/SaleForm";
import { InsuranceProofForm } from "@/components/InsuranceProofForm";
import { ScrollContext, useForm } from "@/hooks/useForm";
import { resetRouter } from "../test-utils/routerMock";

import SignupScreen from "../app/(auth)/signup";
import LoginScreen from "../app/(auth)/login";
import ChangePasswordScreen from "../app/settings/password";
import DocumentsScreen from "../app/settings/documents";

const mockRegister = jest.fn();
const mockLogin = jest.fn();
jest.mock("@/auth/AuthContext", () => ({
  useAuth: () => ({ user: { id: 1 }, register: mockRegister, login: mockLogin }),
}));

const mockCreate = jest.fn();
const mockCounter = jest.fn();
jest.mock("@/api/vrc", () => ({
  ...jest.requireActual("@/api/vrc"),
  market: {
    create: (...a: unknown[]) => mockCreate(...a),
    update: jest.fn(),
    counter: (...a: unknown[]) => mockCounter(...a),
    respond: jest.fn(),
  },
  cars: {
    create: (...a: unknown[]) => mockCreate(...a),
    update: jest.fn(),
    regions: jest.fn(async () => ({ US: [{ code: "ID" }], CA: [{ code: "ON" }] })),
    mine: jest.fn(async () => []),
  },
  identity: { myLicence: jest.fn(async () => null), myVerification: jest.fn(async () => null), submitLicence: jest.fn() },
  insurance: { policies: jest.fn(async () => ({ results: [] })), addPolicy: jest.fn() },
  searchApi: { run: jest.fn(async () => ({})) },
  placesApi: { suggest: jest.fn(async () => []) },
}));
jest.mock("@/components/TownSuggest", () => ({ TownSuggest: () => null }));

beforeEach(() => {
  resetRouter();
  mockCreate.mockReset();
  mockCounter.mockReset();
  mockRegister.mockReset();
  mockLogin.mockReset();
});

const press = (name: string) => fireEvent.press(screen.getByRole("button", { name }));

describe("useForm", () => {
  test("shows every error, jumps to the first field only, and clears one on typing", () => {
    jest.useFakeTimers();
    const scrollTo = jest.fn();
    const content = {};
    const wrapper = ({ children }: { children: ReactNode }) => (
      <ScrollContext.Provider value={{ scrollRef: { current: { scrollTo } as never }, contentRef: { current: content as never } }}>
        {children}
      </ScrollContext.Provider>
    );
    const { result } = renderHook(() => useForm(), { wrapper });
    const focusYear = jest.fn();
    const focusMake = jest.fn();
    const view = (y: number) => ({ measureLayout: (_c: unknown, ok: (x: number, y: number) => void) => ok(0, y) });
    act(() => {
      result.current.register("year", view(300) as never, { focus: focusYear } as never);
      result.current.register("make", view(420) as never, { focus: focusMake } as never);
    });
    let ok = true;
    act(() => {
      ok = result.current.check({ year: "Enter the year.", make: "Enter the make." });
    });
    act(() => {
      jest.runAllTimers();
    });
    expect(ok).toBe(false);
    expect(result.current.errors).toEqual({ year: "Enter the year.", make: "Enter the make." });
    expect(scrollTo).toHaveBeenCalledTimes(1);
    expect(scrollTo).toHaveBeenCalledWith({ y: 268, animated: true });
    expect(focusYear).toHaveBeenCalledTimes(1);
    expect(focusMake).not.toHaveBeenCalled();
    act(() => result.current.clear("year"));
    expect(result.current.errors).toEqual({ make: "Enter the make." });
    jest.useRealTimers();
  });

  test("API field errors land on their fields, others become the general message", () => {
    const { result } = renderHook(() => useForm({ capacity: "seats" }));
    act(() => {
      result.current.register("seats", {} as never);
      result.current.register("email", {} as never);
    });
    act(() => {
      result.current.fail(
        new ApiError(400, "Bad", { capacity: ["Too many seats."], email: ["Already used."], nope: ["Odd"], non_field_errors: ["Try later."] }),
      );
    });
    expect(result.current.errors).toEqual({ seats: "Too many seats.", email: "Already used." });
    expect(result.current.formError).toBe("Try later.");
  });
});

describe("sale form", () => {
  test("pressing save with nothing filled shows each error under its own field", async () => {
    render(<SaleForm initial={EMPTY_SALE} submitLabel="Create listing" onSaved={jest.fn()} />);
    press("Create listing");
    expect(await screen.findByText("Enter the year.")).toBeTruthy();
    for (const m of ["Enter the make.", "Enter the model.", "Set an asking price.", "Choose the title status.", "Choose the transmission."]) {
      expect(screen.getByText(m)).toBeTruthy();
    }
    expect(screen.queryByText(/Fill in year, make and model/)).toBeNull();
    expect(mockCreate).not.toHaveBeenCalled();
  });

  test("an error goes away when the field is fixed", async () => {
    render(<SaleForm initial={EMPTY_SALE} submitLabel="Create listing" onSaved={jest.fn()} />);
    press("Create listing");
    fireEvent.changeText(screen.getByLabelText("Make"), "Ford");
    expect(screen.queryByText("Enter the make.")).toBeNull();
    expect(screen.getByText("Enter the model.")).toBeTruthy();
  });

  test("a server error for one field shows under that field", async () => {
    mockCreate.mockRejectedValue(new ApiError(400, "Bad", { asking_price: ["Enter a price under 1,000,000."] }));
    const draft = { ...EMPTY_SALE, year: "1969", make: "Ford", model: "Mustang", asking_price: "2000000", title_status: "clean", transmission: "manual" };
    render(<SaleForm initial={draft} submitLabel="Create listing" onSaved={jest.fn()} />);
    press("Create listing");
    expect(await screen.findByText("Enter a price under 1,000,000.")).toBeTruthy();
  });

  test("title status and mileage are explained in plain words", () => {
    render(<SaleForm initial={EMPTY_SALE} submitLabel="Create listing" onSaved={jest.fn()} />);
    expect(screen.getByText(/Rebuilt: Was a total loss, then repaired/)).toBeTruthy();
    expect(screen.getByText(/Salvage: Declared a total loss and not yet repaired/)).toBeTruthy();
    expect(screen.getByText(/Clean: Never declared a total loss/)).toBeTruthy();
    expect(screen.getByText(/What the odometer shows now\. If it is unknown, broken or has rolled over/)).toBeTruthy();
    expect(Object.keys(validateSale(EMPTY_SALE))[0]).toBe("year");
  });
});

describe("car form", () => {
  test("every missing field is named under it", async () => {
    render(<CarForm initial={EMPTY_CAR} submitLabel="Save" onSaved={jest.fn()} />);
    press("Save");
    for (const m of ["Enter the year.", "Enter the make.", "Choose the transmission.", "Choose the number of seats.", "Add the license plate (it stays private).", "Enter the state or province.", "Choose the city.", "Set a daily rate."]) {
      expect(await screen.findByText(m)).toBeTruthy();
    }
    expect(mockCreate).not.toHaveBeenCalled();
  });

  test("the API's capacity error shows under Seats", async () => {
    mockCreate.mockRejectedValue(new ApiError(400, "Bad", { capacity: ["Seats must be 1 to 8."] }));
    const d = { ...EMPTY_CAR, year: "1969", make: "Ford", model: "Mustang", transmission: "manual", seats: "4", registration_number: "ABC", state: "ID", city: "Boise", daily_rate: "100" };
    render(<CarForm initial={d} submitLabel="Save" onSaved={jest.fn()} />);
    press("Save");
    expect(await screen.findByText("Seats must be 1 to 8.")).toBeTruthy();
  });

  test("a wrong state code is reported on the state field", () => {
    expect(validateCar({ ...EMPTY_CAR, state: "ZZ" }, ["ID"]).state).toMatch(/two-letter state code/);
  });
});

describe("sign up, log in, password", () => {
  test("sign up names each missing field and the unticked terms", async () => {
    render(<SignupScreen />);
    press("Create account");
    for (const m of ["Enter your first name.", "Enter your last name.", "Enter your email address.", "Choose a password.", "Please accept the Terms and Privacy Policy."]) {
      expect(await screen.findByText(m)).toBeTruthy();
    }
    expect(screen.queryByText(/Enter your name, email and a password/)).toBeNull();
    expect(mockRegister).not.toHaveBeenCalled();
  });

  test("sign up puts a taken email on the email field", async () => {
    mockRegister.mockRejectedValue(new ApiError(400, "Bad", { email: ["An account with this email already exists."] }));
    render(<SignupScreen />);
    fireEvent.changeText(screen.getByLabelText("First name"), "Riley");
    fireEvent.changeText(screen.getByLabelText("Last name"), "Stone");
    fireEvent.changeText(screen.getByLabelText("Email"), "r@example.com");
    fireEvent.changeText(screen.getByLabelText("Password"), "longenough1");
    fireEvent(screen.getByLabelText("I accept the Terms and Privacy Policy"), "valueChange", true);
    press("Create account");
    expect(await screen.findByText("An account with this email already exists.")).toBeTruthy();
  });

  test("log in names the empty email and password", async () => {
    render(<LoginScreen />);
    press("Log in");
    expect(await screen.findByText("Enter your email address.")).toBeTruthy();
    expect(screen.getByText("Enter your password.")).toBeTruthy();
    expect(mockLogin).not.toHaveBeenCalled();
  });

  test("log in shows a wrong password under the password field", async () => {
    mockLogin.mockRejectedValue(new ApiError(401, "No active account found with the given credentials"));
    render(<LoginScreen />);
    fireEvent.changeText(screen.getByLabelText("Email"), "a@b.co");
    fireEvent.changeText(screen.getByLabelText("Password"), "nope");
    press("Log in");
    expect(await screen.findByText("No active account found with the given credentials")).toBeTruthy();
  });

  test("change password: each problem sits under its own box", async () => {
    render(<ChangePasswordScreen />);
    fireEvent.changeText(screen.getByLabelText("New password"), "abc");
    fireEvent.changeText(screen.getByLabelText("New password again"), "abd");
    press("Change password");
    expect(await screen.findByText("Enter your current password.")).toBeTruthy();
    expect(screen.getByText("Use at least 8 characters.")).toBeTruthy();
    expect(screen.getByText("The new passwords do not match.")).toBeTruthy();
  });
});

describe("documents and offers", () => {
  test("insurance never promises cover and says VRC Rides provides none", async () => {
    render(<DocumentsScreen />);
    fireEvent.press(await screen.findByText("Insurance"));
    expect(await screen.findByText(/may not cover/)).toBeTruthy();
    expect(screen.getByText(/VRC Rides does not provide insurance/)).toBeTruthy();
    expect(screen.queryByText(/covers renters/)).toBeNull();
  });

  test("the renter's insurance proof form asks them to check their cover", () => {
    render(<InsuranceProofForm bookingId={4} onDone={jest.fn()} />);
    expect(screen.getByText(/may not cover/)).toBeTruthy();
    expect(screen.getByText(/VRC Rides does not provide insurance/)).toBeTruthy();
  });

  test("the license form names every missing field", async () => {
    render(<DocumentsScreen />);
    press("Submit license");
    for (const m of ["Enter the name as printed on the license.", "Enter the license number.", "Enter the two-letter state or province.", "Choose the expiry date.", "Choose your date of birth.", "Add a photo of the front of the license."]) {
      expect(await screen.findByText(m)).toBeTruthy();
    }
  });

  test("a pending offer's badge says whose turn it is", () => {
    const base = {
      id: 6, listing_title: "1969 Camaro", status: "pending", amount: "28000", currency: "USD", made_by: "seller",
      buyer_name: "Riley", can_respond: true, expires_at: "2031-01-01T00:00:00Z", message: "",
    };
    const { unmount } = render(<OfferCard o={{ ...base, viewer_party: "buyer" } as never} onChange={jest.fn()} />);
    expect(screen.getByText("Your answer")).toBeTruthy();
    unmount();
    render(<OfferCard o={{ ...base, viewer_party: "seller" } as never} onChange={jest.fn()} />);
    expect(screen.getByText("Waiting for buyer")).toBeTruthy();
  });

  test("a bad counter-offer is explained under the counter box", () => {
    const o = {
      id: 5, listing_title: "1969 Camaro", status: "pending", amount: "14000", currency: "USD", made_by: "buyer",
      viewer_party: "seller", buyer_name: "Riley", can_respond: true, expires_at: "2031-01-01T00:00:00Z", message: "",
    };
    render(<OfferCard o={o as never} onChange={jest.fn()} />);
    fireEvent.changeText(screen.getByLabelText("Counter-offer"), "abc");
    press("Counter");
    expect(screen.getByText("Enter an amount in dollars, like 14200.")).toBeTruthy();
    expect(mockCounter).not.toHaveBeenCalled();
  });
});
