/**
 * Accurate Online: request signing, form encoding, and the quotation → Pesanan Penjualan mapping.
 * Pure functions, shared by the server (api/_lib/accurate.ts), scripts and tests. No secrets here.
 * Reference: docs/accurate-api.md.
 */
import type { Quotation } from '../types';

const pad = (n: number) => String(n).padStart(2, '0');
const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

/** Clock time in WIB (UTC+7), independent of the machine's time zone (Vercel runs in UTC). */
function wib(d: Date) {
  const t = new Date(d.getTime() + WIB_OFFSET_MS);
  return { day: t.getUTCDate(), month: t.getUTCMonth() + 1, year: t.getUTCFullYear(), h: t.getUTCHours(), m: t.getUTCMinutes(), s: t.getUTCSeconds() };
}

/** X-Api-Timestamp value: "dd/MM/yyyy HH:mm:ss" in WIB. */
export function accurateTimestamp(d = new Date()): string {
  const w = wib(d);
  return `${pad(w.day)}/${pad(w.month)}/${w.year} ${pad(w.h)}:${pad(w.m)}:${pad(w.s)}`;
}

/** Transaction date "dd/MM/yyyy" (WIB). Accepts a Date or "yyyy-mm-dd". */
export function accurateDate(d: Date | string = new Date()): string {
  if (typeof d === 'string') {
    const m = d.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) return `${m[3]}/${m[2]}/${m[1]}`;
    d = new Date(d);
  }
  const w = wib(d);
  return `${pad(w.day)}/${pad(w.month)}/${w.year}`;
}

/** X-Api-Signature value: Base64(HMAC-SHA256(key = signature secret, message = timestamp)). */
export async function accurateSignature(secret: string, timestamp: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(timestamp)));
  let bin = '';
  for (const b of mac) bin += String.fromCharCode(b);
  return btoa(bin);
}

export type AccurateValue = string | number | boolean | null | undefined | AccurateValue[] | { [k: string]: AccurateValue };

/** Nested object → Accurate's form keys: { detailItem: [{ itemNo: 'A' }] } → { 'detailItem[0].itemNo': 'A' }. Skips empty values. */
export function flattenParams(obj: AccurateValue, prefix = '', out: Record<string, string> = {}): Record<string, string> {
  if (obj === undefined || obj === null || obj === '') return out;
  if (Array.isArray(obj)) obj.forEach((v, i) => flattenParams(v, `${prefix}[${i}]`, out));
  else if (typeof obj === 'object') for (const [k, v] of Object.entries(obj)) flattenParams(v, prefix ? `${prefix}.${k}` : k, out);
  else out[prefix] = String(obj);
  return out;
}

/** Response of POST /api/accurate-order. */
export interface AccurateOrderResult {
  soNumber: string;
  customerNo: string;
  customerCreated: boolean;
  warnings: string[];
}

export interface SalesOrderInput {
  /** Customer number in Accurate (customer/list.do → customerNo). */
  customerNo: string;
  /** The customer's PO number. */
  poNumber: string;
  /** PO date, "yyyy-mm-dd"; default today. */
  poDate?: string;
  /** The letter number printed on the quotation (e.g. 0001/FHM/AG/XI/26). */
  letterNumber?: string;
}

export interface SalesOrderDraft {
  params: Record<string, AccurateValue>;
  /** Things the order could not carry automatically; shown to the user. */
  warnings: string[];
}

/**
 * Quotation (approved, PO received) → body for sales-order/save.do.
 * Prices go in before PPN. PPN comes from each item's tax 1 in Accurate (set by accurate:push-items); useTax1 turns it
 * off for letters that say "harga belum termasuk PPN". Accurate's PPN rate (now 12%) applies, not the portal's.
 */
export function salesOrderFromQuotation(q: Quotation, input: SalesOrderInput): SalesOrderDraft {
  const warnings: string[] = [];
  if (!input.customerNo.trim()) throw new Error('Nomor pelanggan Accurate wajib diisi.');
  if (!input.poNumber.trim()) throw new Error('Nomor PO customer wajib diisi.');
  if (!q.items.length) throw new Error('Penawaran tidak punya barang.');

  const missing = q.items.filter(it => !it.sku?.trim()).map(it => it.productName);
  if (missing.length) throw new Error(`Kode barang kosong: ${missing.join(', ')}. Kode harus sama dengan kode barang di Accurate.`);

  // EXCLUDED = the letter says "harga belum termasuk PPN": no PPN on the order.
  const taxed = (q.taxMode ?? (q.showTax === false ? 'EXCLUDED' : 'ADDED')) !== 'EXCLUDED';
  const detailItem = q.items.map(it => ({
    itemNo: it.sku.trim(),
    detailName: it.productName,
    quantity: it.qty,
    unitPrice: Math.round(it.sellingPrice),
    itemDiscPercent: it.discountPercent > 0 ? String(+it.discountPercent.toFixed(4)) : undefined,
    detailNotes: it.notes?.trim() || undefined,
    useTax1: taxed,
  }));

  const charges = (q.charges ?? []).filter(c => c.amount > 0);
  if (charges.length) {
    warnings.push(
      `Biaya tambahan belum ikut ke Accurate (${charges.map(c => c.label).join(', ')}). Tambahkan manual di Pesanan Penjualan, atau tentukan kode barang jasa untuk biaya ini.`
    );
  }

  const ref = [`PO ${input.poNumber.trim()}`, input.letterNumber ? `Penawaran ${input.letterNumber}` : '', q.customer.contactPerson?.trim() ? `u.p. ${q.customer.contactPerson.trim()}` : '']
    .filter(Boolean)
    .join(' · ');

  return {
    params: {
      customerNo: input.customerNo.trim(),
      poNumber: input.poNumber.trim(),
      transDate: accurateDate(input.poDate ?? new Date()),
      description: ref,
      taxable: taxed,
      inclusiveTax: false,
      cashDiscount: q.extraDiscount && q.extraDiscount > 0 ? Math.round(q.extraDiscount) : undefined,
      detailItem,
    },
    warnings,
  };
}
