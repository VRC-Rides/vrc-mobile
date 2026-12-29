import { render, screen } from "@testing-library/react-native";

import { ClaimView } from "@/components/DamageClaim";
import { claimTransferWords, ownerClaimRow } from "@/lib/claimWords";
import { paymentStatusWord, totalsSets } from "@/lib/earnings";

const claim = (over: Record<string, unknown> = {}) =>
  ({
    id: 7, booking: 12, description: "Dent.", amount_requested: "150.00", currency: "USD", status: "approved",
    status_text: "Approved", capture_amount: "120.00", decision_note: "Photos show the dent.", decided_at: "2031-03-12T16:00:00Z",
    created_at: "2031-03-10T16:00:00Z", photo_ids: [], photos: [], answer_due_at: null, answer_due_text: "", renter_answer: "",
    renter_answered_at: null, deposit_takeable: "0", transfer_status: "sent", transfer_text: "", ...over,
  }) as never;

describe("claim after a decision", () => {
  test("renter reads what was taken and why", () => {
    render(<ClaimView claim={claim()} role="renter" />);
    expect(screen.getByText(/\$120 was taken from your deposit; the rest of the hold is released\./)).toBeTruthy();
    expect(screen.getByText(/Photos show the dent\./)).toBeTruthy();
  });
  test("owner reads the transfer state", () => {
    const { rerender } = render(<ClaimView claim={claim()} role="owner" />);
    expect(screen.getByText(/\$120 for you, on top of the trip payout: sent to your Stripe account/)).toBeTruthy();
    rerender(<ClaimView claim={claim({ transfer_status: "processing" })} role="owner" />);
    expect(screen.getByText(/being sent to your Stripe account/)).toBeTruthy();
    rerender(<ClaimView claim={claim({ transfer_status: "failed" })} role="owner" />);
    expect(screen.getByText(/not sent yet, our team is retrying/)).toBeTruthy();
  });
  test("a rejected claim says nothing about money for the owner", () => {
    render(<ClaimView claim={claim({ status: "rejected", capture_amount: "0.00" })} role="owner" />);
    expect(screen.queryByText(/for you, on top/)).toBeNull();
  });
});

describe("words", () => {
  test("transfer words", () => {
    expect(claimTransferWords("pending")).toBe("being sent to your Stripe account");
    expect(claimTransferWords("failed")).toBe("not sent yet, our team is retrying");
  });
  test("owner trip row only when something was taken", () => {
    expect(ownerClaimRow({ taken: "120.00", currency: "USD", transfer_status: "sent" })).toEqual({ label: "Damage claim, sent", value: "$120" });
    expect(ownerClaimRow({ taken: "120.00", currency: "USD", transfer_status: "failed" })?.label).toBe("Damage claim, not sent yet, retrying");
    expect(ownerClaimRow({ taken: "120.00", currency: "USD", transfer_status: "processing" })?.label).toBe("Damage claim, being sent");
    expect(ownerClaimRow({ taken: "0", currency: "USD", transfer_status: "" })).toBeNull();
    expect(ownerClaimRow(null)).toBeNull();
  });
  test("payment status prefers the server's words, so a hold is never Paid", () => {
    expect(paymentStatusWord({ status: "authorized", status_text: "Held" })).toBe("Held");
    expect(paymentStatusWord({ status: "authorized" })).toBe("Held");
    expect(paymentStatusWord({ status: "succeeded" })).toBe("Paid");
  });
  test("totals are one set per currency, falling back to totals", () => {
    const t = { upcoming: "1", on_hold: "2", paid: "3" };
    expect(totalsSets({ totals: t, totals_by_currency: [{ currency: "USD", ...t }, { currency: "CAD", upcoming: "4", on_hold: "0", paid: "5" }] }, "USD").map((s) => s.currency)).toEqual(["USD", "CAD"]);
    expect(totalsSets({ totals: t }, "CAD")).toEqual([{ currency: "CAD", ...t }]);
  });
});
