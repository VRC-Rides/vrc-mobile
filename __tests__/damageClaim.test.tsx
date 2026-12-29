import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import { ApiError } from "@/api/client";
import { DamageClaimSection } from "@/components/DamageClaim";
import { claimResult, claimWord } from "@/lib/claimWords";
import { resetRouter } from "../test-utils/routerMock";

const mockOpen = jest.fn();
const mockAnswer = jest.fn();
const mockPick = jest.fn();
jest.mock("@/api/vrc", () => ({
  ...jest.requireActual("@/api/vrc"),
  bookings: { damageClaim: (...a: unknown[]) => mockOpen(...a) },
  damageClaims: { ...jest.requireActual("@/api/vrc").damageClaims, answer: (...a: unknown[]) => mockAnswer(...a) },
}));
jest.mock("@/lib/upload", () => ({
  ...jest.requireActual("@/lib/upload"),
  pickPhoto: (...a: unknown[]) => mockPick(...a),
}));
jest.mock("@/auth/storage", () => ({ getAccessToken: jest.fn(async () => "tok") }));
const mockOpenWeb = jest.fn();
jest.mock("@/lib/links", () => ({ openWeb: (...a: unknown[]) => mockOpenWeb(...a) }));

const claim = (over: Record<string, unknown> = {}) => ({
  id: 7, booking: 12, description: "Dent in the left door.", amount_requested: "250.00", currency: "USD",
  status: "open", status_text: "Waiting for review", capture_amount: "0.00", decision_note: "", decided_at: null,
  created_at: "2031-03-12T16:00:00Z", photo_ids: [31, 32], photos: [{ id: 31, by: "owner" }, { id: 32, by: "owner" }],
  answer_due_at: "2031-03-15T16:00:00Z", answer_due_text: "Mar 15, 2031, 10:00 AM, Mountain time", renter_answer: "",
  renter_answered_at: null, deposit_takeable: "250.00", ...over,
});
const booking = (over: Record<string, unknown> = {}) =>
  ({ id: 12, status: "completed", viewer_role: "owner", currency: "USD", deposit_amount: "300.00", claim: null, can_open_claim: true, ...over }) as never;

beforeEach(() => {
  resetRouter();
  [mockOpen, mockAnswer, mockPick, mockOpenWeb].forEach((m) => m.mockReset());
});

describe("owner reports damage", () => {
  test("the button shows only when the API says the claim can be opened", () => {
    const { rerender } = render(<DamageClaimSection b={booking()} onMessage={jest.fn()} onDone={jest.fn()} />);
    expect(screen.getByRole("button", { name: "Report damage" })).toBeTruthy();
    rerender(<DamageClaimSection b={booking({ can_open_claim: false })} onMessage={jest.fn()} onDone={jest.fn()} />);
    expect(screen.queryByRole("button", { name: "Report damage" })).toBeNull();
    rerender(<DamageClaimSection b={booking({ viewer_role: "renter" })} onMessage={jest.fn()} onDone={jest.fn()} />);
    expect(screen.queryByRole("button", { name: "Report damage" })).toBeNull();
  });

  test("a claim needs a description, an amount and at least one photo", async () => {
    render(<DamageClaimSection b={booking()} onMessage={jest.fn()} onDone={jest.fn()} />);
    fireEvent.press(screen.getByRole("button", { name: "Report damage" }));
    fireEvent.press(screen.getByRole("button", { name: "Send the claim" }));
    expect(await screen.findByText("Say what happened.")).toBeTruthy();
    fireEvent.changeText(screen.getByLabelText("What happened"), "Dent in the left door.");
    fireEvent.press(screen.getByRole("button", { name: "Send the claim" }));
    expect(await screen.findByText("Enter the amount you ask for.")).toBeTruthy();
    fireEvent.changeText(screen.getByLabelText("Amount asked (USD)"), "250");
    fireEvent.press(screen.getByRole("button", { name: "Send the claim" }));
    expect(await screen.findByText("Add at least one photo of the damage.")).toBeTruthy();
    expect(mockOpen).not.toHaveBeenCalled();
  });

  test("sends description, amount and photos as one form", async () => {
    mockPick.mockResolvedValue({ uri: "file:///a.jpg", name: "a.jpg", type: "image/jpeg" });
    mockOpen.mockResolvedValue(claim());
    const done = jest.fn();
    render(<DamageClaimSection b={booking()} onMessage={jest.fn()} onDone={done} />);
    fireEvent.press(screen.getByRole("button", { name: "Report damage" }));
    fireEvent.changeText(screen.getByLabelText("What happened"), "Dent in the left door.");
    fireEvent.changeText(screen.getByLabelText("Amount asked (USD)"), "250");
    fireEvent.press(screen.getByLabelText("Photos of the damage: library"));
    expect(await screen.findByText("a.jpg")).toBeTruthy();
    fireEvent.press(screen.getByRole("button", { name: "Send the claim" }));
    await waitFor(() => expect(mockOpen).toHaveBeenCalled());
    const [id, fd] = mockOpen.mock.calls[0] as [number, FormData];
    expect(id).toBe(12);
    expect(fd.get("amount_requested")).toBe("250");
    expect(fd.get("description")).toBe("Dent in the left door.");
    expect(fd.getAll("photos")).toHaveLength(1);
    await waitFor(() => expect(done).toHaveBeenCalled());
  });

  test("a server message is shown and the form stays", async () => {
    mockPick.mockResolvedValue({ uri: "file:///a.jpg", name: "a.jpg", type: "image/jpeg" });
    mockOpen.mockRejectedValue(new ApiError(400, "x", ["Damage claims must be opened within 48 hours of return."]));
    render(<DamageClaimSection b={booking()} onMessage={jest.fn()} onDone={jest.fn()} />);
    fireEvent.press(screen.getByRole("button", { name: "Report damage" }));
    fireEvent.changeText(screen.getByLabelText("What happened"), "Scratch");
    fireEvent.changeText(screen.getByLabelText("Amount asked (USD)"), "5");
    fireEvent.press(screen.getByLabelText("Photos of the damage: camera"));
    await screen.findByText("a.jpg");
    fireEvent.press(screen.getByRole("button", { name: "Send the claim" }));
    expect(await screen.findByText("Damage claims must be opened within 48 hours of return.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Send the claim" })).toBeTruthy();
  });
});

describe("both sides see the claim", () => {
  test("amount, what can be taken, the answer date and the photos with the token", async () => {
    render(<DamageClaimSection b={booking({ claim: claim(), can_open_claim: false })} onMessage={jest.fn()} onDone={jest.fn()} />);
    expect(screen.getByText("Damage claim, $250 asked (Waiting for review)")).toBeTruthy();
    expect(screen.getByText("Dent in the left door.")).toBeTruthy();
    expect(screen.getByText("Up to $250 can be taken from the deposit.")).toBeTruthy();
    expect(screen.getByText("The renter can answer until Mar 15, 2031, 10:00 AM, Mountain time.")).toBeTruthy();
    const photo = await screen.findByLabelText("Claim photo 1");
    await waitFor(() => expect(photo.props.source.headers).toEqual(expect.objectContaining({ Authorization: "Bearer tok" })));
    expect(photo.props.source.uri).toMatch(/\/api\/trip-photos\/claim\/31\/$/);
  });

  test("with no deposit held it says nothing can be taken, not up to $0", () => {
    // Live QA app walk, Dec 2026.
    render(
      <DamageClaimSection b={booking({ claim: claim({ deposit_takeable: "0" }), can_open_claim: false })} onMessage={jest.fn()} onDone={jest.fn()} />,
    );
    expect(screen.getByText("No deposit is held for this trip, so nothing can be taken through VRC Rides.")).toBeTruthy();
    expect(screen.queryByText(/Up to \$0/)).toBeNull();
  });

  test("the renter answers with text and photos", async () => {
    mockPick.mockResolvedValue({ uri: "file:///b.jpg", name: "b.jpg", type: "image/jpeg" });
    mockAnswer.mockResolvedValue(claim());
    const done = jest.fn();
    render(<DamageClaimSection b={booking({ viewer_role: "renter", claim: claim(), can_open_claim: false })} onMessage={jest.fn()} onDone={done} />);
    expect(screen.getByText(/Up to \$250 can be taken from your deposit/)).toBeTruthy();
    expect(screen.getByText("Answer by Mar 15, 2031, 10:00 AM, Mountain time.")).toBeTruthy();
    fireEvent.press(screen.getByRole("button", { name: "Send my answer" }));
    expect(await screen.findByText("Write your answer.")).toBeTruthy();
    expect(mockAnswer).not.toHaveBeenCalled();
    fireEvent.changeText(screen.getByLabelText("Your answer"), "It was there when I picked it up.");
    fireEvent.press(screen.getByLabelText("Photos (optional): library"));
    await screen.findByText("b.jpg");
    fireEvent.press(screen.getByRole("button", { name: "Send my answer" }));
    await waitFor(() => expect(mockAnswer).toHaveBeenCalled());
    const [id, fd] = mockAnswer.mock.calls[0] as [number, FormData];
    expect(id).toBe(7);
    expect(fd.get("text")).toBe("It was there when I picked it up.");
    expect(fd.getAll("photos")).toHaveLength(1);
    await waitFor(() => expect(done).toHaveBeenCalled());
  });

  test("an answered claim shows the answer to both sides and no answer form", () => {
    const answered = claim({ renter_answer: "Already there at pickup.", renter_answered_at: "2031-03-13T16:00:00Z", photos: [{ id: 31, by: "owner" }, { id: 40, by: "renter" }] });
    const { rerender } = render(<DamageClaimSection b={booking({ viewer_role: "renter", claim: answered, can_open_claim: false })} onMessage={jest.fn()} onDone={jest.fn()} />);
    expect(screen.getByText("Already there at pickup.")).toBeTruthy();
    expect(screen.getByText(/^Your answer/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Send my answer" })).toBeNull();
    rerender(<DamageClaimSection b={booking({ claim: answered, can_open_claim: false })} onMessage={jest.fn()} onDone={jest.fn()} />);
    expect(screen.getByText(/^The renter's answer/)).toBeTruthy();
  });

  test("the renter can message the owner or contact support", () => {
    const onMessage = jest.fn();
    render(<DamageClaimSection b={booking({ viewer_role: "renter", claim: claim(), can_open_claim: false })} onMessage={onMessage} onDone={jest.fn()} />);
    fireEvent.press(screen.getByRole("button", { name: "Message the owner" }));
    expect(onMessage).toHaveBeenCalled();
    fireEvent.press(screen.getByRole("button", { name: "Contact support" }));
    expect(mockOpenWeb).toHaveBeenCalledWith("/contact");
  });

  test("no claim and none to open: nothing is shown", () => {
    render(<DamageClaimSection b={booking({ viewer_role: "renter", can_open_claim: false })} onMessage={jest.fn()} onDone={jest.fn()} />);
    expect(screen.queryByText(/damage/i)).toBeNull();
  });
});

describe("the decision in words", () => {
  const decided = (status: string, taken: string) => ({ status, capture_amount: taken, amount_requested: "250.00", currency: "USD", status_text: "" }) as never;

  test("a $0 result is never called approved", () => {
    expect(claimWord(decided("approved", "0.00"))).toBe("Rejected");
    expect(claimResult(decided("approved", "0.00"))).toBe("Rejected. Nothing is taken from the deposit.");
    expect(claimResult(decided("rejected", "0.00"))).toBe("Rejected. Nothing is taken from the deposit.");
  });

  test("approved in full and in part say how much is taken", () => {
    expect(claimWord(decided("approved", "250.00"))).toBe("Approved in full");
    expect(claimResult(decided("approved", "250.00"))).toBe("Approved in full. $250 is taken from the deposit.");
    expect(claimWord(decided("approved", "100.00"))).toBe("Approved in part");
    expect(claimResult(decided("approved", "100.00"))).toBe("Approved in part. $100 of $250 is taken from the deposit.");
  });

  test("a decided claim shows the result, the reason and no $0 approval", () => {
    const c = claim({ status: "approved", capture_amount: "0.00", decision_note: "No proof of damage.", decided_at: "2031-03-16T16:00:00Z" });
    render(<DamageClaimSection b={booking({ claim: c, can_open_claim: true })} onMessage={jest.fn()} onDone={jest.fn()} />);
    expect(screen.getByText(/Rejected\. Nothing is taken from the deposit\./)).toBeTruthy();
    expect(screen.getByText(/Reason: No proof of damage\./)).toBeTruthy();
    expect(screen.queryByText(/Approved/)).toBeNull();
  });
});
