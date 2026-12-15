const roundCurrency = (amount: number) => Math.round((amount + Number.EPSILON) * 100) / 100;

export function getMembershipFeeWithoutCardFee(
  amount: number | null | undefined,
  cardFee: number,
  cardClearingFee: number,
): number {
  const fee = Number(amount || 0);
  if (Math.abs(fee - cardFee) < 0.005) {
    return roundCurrency(Math.max(fee - cardClearingFee, 0));
  }
  return fee;
}

export function getInvoiceRevenueWithoutCardFee(
  invoice: { amount?: number | null; prorated_amount?: number | null },
  cardFee: number,
  cardClearingFee: number,
): number {
  const collected = Number(invoice.prorated_amount ?? invoice.amount ?? 0);
  if (Math.abs(Number(invoice.amount || 0) - cardFee) < 0.005) {
    return roundCurrency(Math.max(collected - cardClearingFee, 0));
  }
  return collected;
}
