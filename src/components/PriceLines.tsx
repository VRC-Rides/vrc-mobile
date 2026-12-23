import { Line } from "@/components/UI";
import { money } from "@/lib/format";

interface Lines {
  currency: string;
  days: number;
  subtotal: string;
  addon_amount: string;
  service_fee: string;
  tax: string;
  total: string;
  deposit: string;
}

/** The same breakdown the renter is charged: rental, add-ons, fee, tax, total; deposit is a hold. */
export function PriceLines({ q }: { q: Lines }): JSX.Element {
  const m = (v: string) => money(v, q.currency);
  return (
    <>
      <Line label={`Rental, ${q.days} day${q.days === 1 ? "" : "s"}`} value={m(q.subtotal)} />
      {Number(q.addon_amount) > 0 ? <Line label="Add-ons" value={m(q.addon_amount)} /> : null}
      {Number(q.service_fee) > 0 ? <Line label="Service fee" value={m(q.service_fee)} /> : null}
      {Number(q.tax) > 0 ? <Line label="Tax" value={m(q.tax)} /> : null}
      <Line label="Total" value={m(q.total)} strong />
      {Number(q.deposit) > 0 ? (
        <Line label="Security deposit (hold, released after the trip)" value={m(q.deposit)} />
      ) : null}
    </>
  );
}
