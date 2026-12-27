import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import { ApiError } from "@/api/client";
import { DamageClaimSection } from "@/components/DamageClaim";
import { resetRouter } from "../test-utils/routerMock";

const mockOpen = jest.fn();
const mockClaims = jest.fn();
const mockPick = jest.fn();
jest.mock("@/api/vrc", () => ({
  ...jest.requireActual("@/api/vrc"),
  bookings: { damageClaim: (...a: unknown[]) => mockOpen(...a) },
  damageClaims: { ...jest.requireActual("@/api/vrc").damageClaims, list: (...a: unknown[]) => mockClaims(...a) },
}));
jest.mock("@/lib/upload", () => ({
  ...jest.requireActual("@/lib/upload"),
  pickPhoto: (...a: unknown[]) => mockPick(...a),
}));
jest.mock("@/auth/storage", () => ({ getAccessToken: jest.fn(async () => "tok") }));
const mockOpenWeb = jest.fn();
jest.mock("@/lib/links", () => ({ openWeb: (...a: unknown[]) => mockOpenWeb(...a) }));

const soon = (hours: number): string => new Date(Date.now() + hours * 3600_000).toISOString();
const booking = (over: Record<string, unknown> = {}) =>
  ({ id: 12, status: "completed", viewer_role: "owner", currency: "USD", end_at: soon(-5), deposit_amount: "300.00", ...over }) as never;
const claim = (over: Record<string, unknown> = {}) => ({
  id: 7, booking: 12, description: "Dent in the left door.", amount_requested: "250.00", currency: "USD",
  status: "open", capture_amount: "0.00", decision_note: "", photo_ids: [31, 32], created_at: soon(-1), ...over,
});

beforeEach(() => {
  resetRouter();
  [mockOpen, mockClaims, mockPick, mockOpenWeb].forEach((m) => m.mockReset());
  mockClaims.mockResolvedValue([]);
});

describe("owner", () => {
  test("shows Report damage within the claim window and opens the form", async () => {
    render(<DamageClaimSection b={booking()} onMessage={jest.fn()} />);
    fireEvent.press(await screen.findByRole("button", { name: "Report damage" }));
    expect(screen.getByLabelText("Amount claimed (USD)")).toBeTruthy();
    expect(screen.getByLabelText("What happened")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Camera" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Photos" })).toBeTruthy();
  });

  test("no Report damage after the 48 hour window, before the trip ends, or for a renter", async () => {
    const { rerender } = render(<DamageClaimSection b={booking({ end_at: soon(-60) })} onMessage={jest.fn()} />);
    await waitFor(() => expect(mockClaims).toHaveBeenCalled());
    expect(screen.queryByRole("button", { name: "Report damage" })).toBeNull();
    rerender(<DamageClaimSection b={booking({ status: "confirmed" })} onMessage={jest.fn()} />);
    expect(screen.queryByRole("button", { name: "Report damage" })).toBeNull();
    rerender(<DamageClaimSection b={booking({ viewer_role: "renter" })} onMessage={jest.fn()} />);
    expect(screen.queryByRole("button", { name: "Report damage" })).toBeNull();
  });

  test("empty fields are stopped with a message on each field and nothing is sent", async () => {
    render(<DamageClaimSection b={booking()} onMessage={jest.fn()} />);
    fireEvent.press(await screen.findByRole("button", { name: "Report damage" }));
    fireEvent.press(screen.getByRole("button", { name: "Send damage claim" }));
    expect(await screen.findByText("Enter the amount you are claiming.")).toBeTruthy();
    expect(screen.getByText("Tell us what happened.")).toBeTruthy();
    expect(mockOpen).not.toHaveBeenCalled();
  });

  test("sends amount, description and photos as one form, then shows the waiting claim", async () => {
    mockPick.mockResolvedValue({ uri: "file:///a.jpg", name: "a.jpg", type: "image/jpeg" });
    mockOpen.mockResolvedValue(claim());
    render(<DamageClaimSection b={booking()} onMessage={jest.fn()} />);
    fireEvent.press(await screen.findByRole("button", { name: "Report damage" }));
    fireEvent.changeText(screen.getByLabelText("Amount claimed (USD)"), "250");
    fireEvent.changeText(screen.getByLabelText("What happened"), "Dent in the left door.");
    fireEvent.press(screen.getByRole("button", { name: "Photos" }));
    expect(await screen.findByText("a.jpg")).toBeTruthy();
    mockClaims.mockResolvedValue([claim()]);
    fireEvent.press(screen.getByRole("button", { name: "Send damage claim" }));
    await waitFor(() => expect(mockOpen).toHaveBeenCalled());
    const [id, fd] = mockOpen.mock.calls[0] as [number, FormData];
    expect(id).toBe(12);
    expect(fd.get("amount_requested")).toBe("250");
    expect(fd.get("description")).toBe("Dent in the left door.");
    expect(fd.getAll("photos")).toHaveLength(1);
    expect(await screen.findByText("Damage claim: waiting for review")).toBeTruthy();
    expect(screen.getByText("Amount claimed: $250")).toBeTruthy();
    expect(screen.getByText("Dent in the left door.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Report damage" })).toBeNull();
  });

  test("a server error lands on its own field", async () => {
    mockOpen.mockRejectedValue(new ApiError(400, "bad", { amount_requested: ["Ensure this value is greater than or equal to 0."] }));
    render(<DamageClaimSection b={booking()} onMessage={jest.fn()} />);
    fireEvent.press(await screen.findByRole("button", { name: "Report damage" }));
    fireEvent.changeText(screen.getByLabelText("Amount claimed (USD)"), "5");
    fireEvent.changeText(screen.getByLabelText("What happened"), "Scratch");
    fireEvent.press(screen.getByRole("button", { name: "Send damage claim" }));
    expect(await screen.findByText("Ensure this value is greater than or equal to 0.")).toBeTruthy();
  });

  test("a general server message (window closed) is shown and the form stays", async () => {
    mockOpen.mockRejectedValue(new ApiError(400, "Damage claims must be opened within 48 hours of return.", ["Damage claims must be opened within 48 hours of return."]));
    render(<DamageClaimSection b={booking()} onMessage={jest.fn()} />);
    fireEvent.press(await screen.findByRole("button", { name: "Report damage" }));
    fireEvent.changeText(screen.getByLabelText("Amount claimed (USD)"), "5");
    fireEvent.changeText(screen.getByLabelText("What happened"), "Scratch");
    fireEvent.press(screen.getByRole("button", { name: "Send damage claim" }));
    expect(await screen.findByText("Damage claims must be opened within 48 hours of return.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Send damage claim" })).toBeTruthy();
  });

  test("a photo can be removed before sending", async () => {
    mockPick.mockResolvedValue({ uri: "file:///a.jpg", name: "a.jpg", type: "image/jpeg" });
    render(<DamageClaimSection b={booking()} onMessage={jest.fn()} />);
    fireEvent.press(await screen.findByRole("button", { name: "Report damage" }));
    fireEvent.press(screen.getByRole("button", { name: "Camera" }));
    fireEvent.press(await screen.findByRole("button", { name: "Remove a.jpg" }));
    expect(screen.queryByText("a.jpg")).toBeNull();
  });
});

describe("claim shown on the trip", () => {
  test("owner sees an approved claim with what was taken from the deposit", async () => {
    mockClaims.mockResolvedValue([claim({ status: "approved", capture_amount: "200.00", decision_note: "Photos match." })]);
    render(<DamageClaimSection b={booking()} onMessage={jest.fn()} />);
    expect(await screen.findByText("Damage claim: approved")).toBeTruthy();
    expect(screen.getByText("Taken from the renter's deposit: $200")).toBeTruthy();
    expect(screen.getByText("Photos match.")).toBeTruthy();
  });

  test("renter sees the claim, what it means for the deposit, and can answer", async () => {
    const onMessage = jest.fn();
    mockClaims.mockResolvedValue([claim()]);
    render(<DamageClaimSection b={booking({ viewer_role: "renter" })} onMessage={onMessage} />);
    expect(await screen.findByText("Damage claim: waiting for review")).toBeTruthy();
    expect(screen.getByText("Amount claimed: $250")).toBeTruthy();
    expect(screen.getByText("Dent in the left door.")).toBeTruthy();
    expect(screen.getByText(/Your deposit of \$300 is held until an admin decides/)).toBeTruthy();
    fireEvent.press(screen.getByRole("button", { name: "Message the owner" }));
    expect(onMessage).toHaveBeenCalled();
    fireEvent.press(screen.getByRole("button", { name: "Contact support" }));
    expect(mockOpenWeb).toHaveBeenCalledWith("/contact");
    expect(screen.queryByRole("button", { name: "Report damage" })).toBeNull();
  });

  test("renter of a rejected claim is told the deposit is released", async () => {
    mockClaims.mockResolvedValue([claim({ status: "rejected" })]);
    render(<DamageClaimSection b={booking({ viewer_role: "renter" })} onMessage={jest.fn()} />);
    expect(await screen.findByText("Damage claim: not approved")).toBeTruthy();
    expect(screen.getByText("Your deposit is not charged for this claim.")).toBeTruthy();
  });

  test("renter of an approved claim sees the amount taken", async () => {
    mockClaims.mockResolvedValue([claim({ status: "approved", capture_amount: "120.00" })]);
    render(<DamageClaimSection b={booking({ viewer_role: "renter" })} onMessage={jest.fn()} />);
    expect(await screen.findByText("Taken from your deposit: $120")).toBeTruthy();
  });

  test("claims on other trips are not shown, and a trip with none shows nothing for a renter", async () => {
    mockClaims.mockResolvedValue([claim({ booking: 99 })]);
    render(<DamageClaimSection b={booking({ viewer_role: "renter" })} onMessage={jest.fn()} />);
    await waitFor(() => expect(mockClaims).toHaveBeenCalled());
    expect(screen.queryByText(/Damage claim/)).toBeNull();
  });

  test("photos are fetched with the signed-in token", async () => {
    mockClaims.mockResolvedValue([claim()]);
    render(<DamageClaimSection b={booking({ viewer_role: "renter" })} onMessage={jest.fn()} />);
    const photo = await screen.findByLabelText("Claim photo 1");
    await waitFor(() => expect(photo.props.source.headers).toEqual(expect.objectContaining({ Authorization: "Bearer tok" })));
    expect(photo.props.source.uri).toMatch(/\/api\/trip-photos\/claim\/31\/$/);
  });
});
