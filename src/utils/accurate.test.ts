import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { accurateDate, accurateSignature, accurateTimestamp, flattenParams, salesOrderFromQuotation } from './accurate';
import type { Quotation } from '../types';

test('timestamp and dates are in WIB whatever the machine time zone', () => {
  // 2026-11-26 17:30:05 UTC = 27/11/2026 00:30:05 WIB
  const d = new Date(Date.UTC(2026, 10, 26, 17, 30, 5));
  assert.equal(accurateTimestamp(d), '27/11/2026 00:30:05');
  assert.equal(accurateDate(d), '27/11/2026');
  assert.equal(accurateDate('2026-11-05'), '05/11/2026');
});

test('signature is Base64 HMAC-SHA256 of the timestamp', async () => {
  const ts = '26/11/2026 14:05:09';
  const expected = createHmac('sha256', 'rahasia').update(ts).digest('base64');
  assert.equal(await accurateSignature('rahasia', ts), expected);
});

test('flattenParams writes Accurate index notation and skips empty values', () => {
  assert.deepEqual(
    flattenParams({ customerNo: 'C.1', note: '', detailItem: [{ itemNo: 'A', quantity: 2, useTax1: true, x: undefined }], filter: { transDate: { op: 'BETWEEN', val: ['01/11/2026', '30/11/2026'] } } }),
    {
      customerNo: 'C.1',
      'detailItem[0].itemNo': 'A',
      'detailItem[0].quantity': '2',
      'detailItem[0].useTax1': 'true',
      'filter.transDate.op': 'BETWEEN',
      'filter.transDate.val[0]': '01/11/2026',
      'filter.transDate.val[1]': '30/11/2026',
    }
  );
});

const item = (over: Partial<Quotation['items'][number]> = {}): Quotation['items'][number] => ({
  id: 'i1',
  productId: 'p1',
  productName: 'Kursi Chairman 700 C',
  sku: 'CH700C',
  category: 'Office Chair',
  image: '',
  qty: 10,
  unit: 'Unit',
  cogs: 0,
  basePrice: 3_773_000,
  sellingPrice: 3_773_000,
  discountPercent: 5,
  subtotal: 35_843_500,
  ...over,
});

const quote = (over: Partial<Quotation> = {}): Quotation =>
  ({
    id: 'q1',
    quotationNumber: 'Q-1',
    customer: { companyName: 'PT Contoh', contactPerson: 'Budi', phone: '', email: '', address: '', city: '' },
    items: [item()],
    taxMode: 'ADDED',
    charges: [],
    ...over,
  }) as Quotation;

test('sales order carries items before PPN, PO reference and extra discount', () => {
  const { params, warnings } = salesOrderFromQuotation(quote({ extraDiscount: 100_000 }), {
    customerNo: 'C.00001',
    poNumber: 'PO/123',
    poDate: '2026-11-26',
    letterNumber: '0001/FHM/AG/XI/26',
  });
  assert.deepEqual(warnings, []);
  assert.equal(params.customerNo, 'C.00001');
  assert.equal(params.poNumber, 'PO/123');
  assert.equal(params.transDate, '26/11/2026');
  assert.equal(params.description, 'PO PO/123 · Penawaran 0001/FHM/AG/XI/26 · u.p. Budi');
  assert.equal(params.taxable, true);
  assert.equal(params.cashDiscount, 100_000);
  assert.deepEqual(params.detailItem, [
    { itemNo: 'CH700C', detailName: 'Kursi Chairman 700 C', quantity: 10, unitPrice: 3_773_000, itemDiscPercent: '5', detailNotes: undefined, useTax1: true },
  ]);
});

test('no PPN when the letter says prices exclude PPN', () => {
  const { params } = salesOrderFromQuotation(quote({ taxMode: 'EXCLUDED' }), { customerNo: 'C.1', poNumber: 'PO-1' });
  assert.equal(params.taxable, false);
  assert.equal((params.detailItem as any[])[0].useTax1, false);
});

test('charges become a warning; missing codes and PO are errors', () => {
  const { warnings } = salesOrderFromQuotation(quote({ charges: [{ id: 'c', kind: 'INSTALL', label: 'Jasa pasang', amount: 500_000 }] }), {
    customerNo: 'C.1',
    poNumber: 'PO-1',
  });
  assert.match(warnings[0], /Jasa pasang/);
  assert.throws(() => salesOrderFromQuotation(quote({ items: [item({ sku: '' })] }), { customerNo: 'C.1', poNumber: 'PO-1' }), /Kode barang kosong/);
  assert.throws(() => salesOrderFromQuotation(quote(), { customerNo: 'C.1', poNumber: ' ' }), /PO/);
});
