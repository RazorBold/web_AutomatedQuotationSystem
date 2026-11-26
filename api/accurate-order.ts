/**
 * POST /api/accurate-order  { quotationId }
 * Creates the Pesanan Penjualan in Accurate Online for a won quotation whose customer PO is recorded.
 * The customer is found in Accurate by name, or created from the quotation's customer data.
 * The result (SO number, or the error) is written back on the quotation.
 *
 * Allowed: the owning Sales rep, Sales Support, Management. Env: ACCURATE_API_TOKEN, ACCURATE_SIGNATURE_SECRET.
 */
import { admin, handle, HttpError, json, readJson, requireCaller } from './_lib/server.js';
import { AccurateClient, accurateConfigured } from './_lib/accurate.js';
import { accurateDate, salesOrderFromQuotation, type AccurateOrderResult } from '../src/utils/accurate.js';
import type { CustomerInfo, Quotation } from '../src/types/index.js';

type Row = Record<string, any>;

async function findOrCreateCustomer(ac: AccurateClient, c: CustomerInfo): Promise<{ customerNo: string; created: boolean }> {
  const name = c.companyName.trim();
  if (!name) throw new HttpError(422, 'Nama instansi customer kosong.');
  const found = await ac.list<Row[]>('customer', { fields: 'id,customerNo,name', pageSize: 50, filter: { keywords: { op: 'CONTAIN', val: [name] } } });
  const same = found.d.find(x => String(x.name).trim().toLowerCase() === name.toLowerCase());
  if (same) return { customerNo: same.customerNo, created: false };
  const saved = await ac.save<Row>('customer', {
    name,
    transDate: accurateDate(),
    billStreet: c.address?.trim() || undefined,
    billCity: c.city?.trim() || undefined,
    mobilePhone: c.phone?.trim() || undefined,
    email: c.email?.trim() || undefined,
  });
  const customerNo = (saved.r as Row | undefined)?.customerNo;
  if (!customerNo) throw new Error('Accurate tidak mengembalikan nomor pelanggan baru.');
  return { customerNo, created: true };
}

export const POST = handle(async request => {
  const caller = await requireCaller(request);
  const { quotationId } = await readJson<{ quotationId?: string }>(request);
  if (!quotationId) throw new HttpError(400, 'quotationId wajib diisi.');

  const db = admin();
  const { data: q, error } = await db.from('quotations').select('*, quotation_items(*), quotation_charges(*)').eq('id', quotationId).maybeSingle();
  if (error) throw new HttpError(500, error.message);
  if (!q) throw new HttpError(404, 'Penawaran tidak ditemukan.');
  if (caller.role === 'SALES' && q.sales_id !== caller.id) throw new HttpError(403, 'Anda tidak memiliki akses ke penawaran ini.');
  if (q.outcome !== 'WON' || !q.po_number) throw new HttpError(409, 'Tandai penawaran sebagai Menang dan isi nomor PO dulu.');
  if (q.accurate_status === 'SENT') {
    throw new HttpError(409, `Sudah masuk ke Accurate sebagai ${q.accurate_so_number}.`);
  }
  if (!accurateConfigured()) throw new HttpError(503, 'Accurate belum disambungkan. Hubungi admin untuk mengisi kunci API Accurate.');

  const quote = {
    quotationNumber: q.quotation_number,
    customer: q.customer as CustomerInfo,
    taxMode: q.tax_mode ?? undefined,
    showTax: q.show_tax ?? true,
    extraDiscount: Number(q.extra_discount || 0),
    charges: ((q.quotation_charges ?? []) as Row[]).map(c => ({ id: c.id, kind: c.kind, label: c.label, amount: Number(c.amount) })),
    items: ((q.quotation_items ?? []) as Row[])
      .sort((a, b) => a.position - b.position)
      .map(i => ({ productName: i.product_name, sku: i.sku, qty: i.qty, sellingPrice: Number(i.selling_price), discountPercent: Number(i.discount_percent), notes: i.notes })),
  } as unknown as Quotation;

  const record = (ok: boolean, extra: { customerNo?: string; soNumber?: string; soId?: number; error?: string; warnings?: string[] }) =>
    db.rpc('record_accurate_result', {
      p_id: q.id,
      p_by: caller.name,
      p_ok: ok,
      p_customer_no: extra.customerNo ?? null,
      p_so_number: extra.soNumber ?? null,
      p_so_id: extra.soId ?? null,
      p_error: extra.error ?? null,
      p_warnings: extra.warnings ?? null,
    });

  let customerNo: string | undefined;
  try {
    const ac = new AccurateClient();
    const customer = q.accurate_customer_no ? { customerNo: q.accurate_customer_no as string, created: false } : await findOrCreateCustomer(ac, quote.customer);
    customerNo = customer.customerNo;
    const { params, warnings } = salesOrderFromQuotation(quote, {
      customerNo,
      poNumber: q.po_number,
      poDate: q.po_date ?? undefined,
      letterNumber: q.quotation_number,
    });
    const saved = await ac.save<Row>('sales-order', params);
    const so = saved.r as Row | undefined;
    if (!so?.number) throw new Error('Accurate tidak mengembalikan nomor Pesanan Penjualan.');
    const { error: recErr } = await record(true, { customerNo, soNumber: so.number, soId: so.id, warnings });
    if (recErr) throw new HttpError(500, `Pesanan ${so.number} sudah dibuat di Accurate, tapi gagal dicatat di portal: ${recErr.message}`);
    const result: AccurateOrderResult = { soNumber: so.number, customerNo, customerCreated: customer.created, warnings };
    return json(result);
  } catch (e) {
    if (e instanceof HttpError && e.status === 500) throw e;
    const message = (e as Error).message;
    await record(false, { customerNo, error: message });
    throw new HttpError(502, message);
  }
});
