import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getInvoiceRevenueWithoutCardFee, getMembershipFeeWithoutCardFee } from './membershipFees';

test('the default card-priced annual fee becomes the $300 base dues amount', () => {
  assert.equal(getMembershipFeeWithoutCardFee(309.27, 309.27, 9.27), 300);
});

test('annual fees already stored at the $300 ACH/check price stay unchanged', () => {
  assert.equal(getMembershipFeeWithoutCardFee(300, 309.27, 9.27), 300);
});

test('custom annual fees are not assumed to contain the card clearing fee', () => {
  assert.equal(getMembershipFeeWithoutCardFee(1000, 309.27, 9.27), 1000);
});

test('paid card invoices exclude the clearing fee from collected revenue', () => {
  assert.equal(getInvoiceRevenueWithoutCardFee({ amount: 309.27 }, 309.27, 9.27), 300);
});

test('paid prorated card invoices exclude only the flat clearing fee', () => {
  assert.equal(getInvoiceRevenueWithoutCardFee({ amount: 309.27, prorated_amount: 205.05 }, 309.27, 9.27), 195.78);
});

test('paid invoices already at the base price remain unchanged', () => {
  assert.equal(getInvoiceRevenueWithoutCardFee({ amount: 300 }, 309.27, 9.27), 300);
});
