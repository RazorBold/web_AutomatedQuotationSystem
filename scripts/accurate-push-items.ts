/**
 * Sends the portal catalog (Airtable products) to Accurate Online as Barang & Jasa, same codes as the portal.
 * Safe to run again: items whose code already exists in Accurate are updated (name, category, price, PPN), new ones created.
 * Categories and units are created by Accurate automatically.
 *
 *   npm run accurate:push-items -- --dry          show what would be sent, send nothing
 *   npm run accurate:push-items -- --limit 5      send the first 5 only
 *   npm run accurate:push-items                   send everything
 *
 * Reads VITE_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and ACCURATE_* from .env.local.
 */
import { config } from 'dotenv';
import { createClient } from '@supabase/supabase-js';
import { AccurateClient } from '../api/_lib/accurate.ts';

config({ path: '.env.local', quiet: true });
config({ quiet: true });

const args = process.argv.slice(2);
const DRY = args.includes('--dry');
const limitAt = args.indexOf('--limit');
const LIMIT = limitAt >= 0 ? Number(args[limitAt + 1]) : Infinity;
const BATCH = 100; // Accurate bulk-save maximum
/** Accurate's PPN tax, by its description (tax/list.do → description). Set on every item so sales orders carry PPN. */
const PPN_TAX_NAME = process.env.ACCURATE_PPN_TAX_NAME || 'Pajak Pertambahan Nilai';

interface Row {
  sku: string;
  name: string;
  category: string;
  unit: string;
  base_price: number;
}

const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) throw new Error('VITE_SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY wajib ada di .env.local');
const db = createClient(url, key, { auth: { persistSession: false } });

// 1. Portal catalog (PostgREST returns at most 1000 rows per request).
const products: Row[] = [];
for (let from = 0; ; from += 1000) {
  const { data, error } = await db
    .from('products')
    .select('sku,name,category,unit,base_price')
    .like('source_id', 'airtable:%')
    .order('sku')
    .range(from, from + 999);
  if (error) throw error;
  products.push(...(data as Row[]));
  if (!data || data.length < 1000) break;
}
const todo = products.slice(0, LIMIT);
console.log(`Katalog portal: ${products.length} produk Airtable${Number.isFinite(LIMIT) ? `, dikirim ${todo.length}` : ''}.`);

// 2. What Accurate already has (code → id), so a rerun updates instead of duplicating.
const ac = new AccurateClient();
const existing = new Map<string, number>();
for (let page = 1; ; page++) {
  const r = await ac.list<{ id: number; no: string }[]>('item', { fields: 'id,no', page, pageSize: 100 });
  for (const it of r.d) existing.set(it.no.toUpperCase(), it.id);
  if (!r.sp || page >= r.sp.pageCount) break;
}
console.log(`Sudah ada di Accurate: ${existing.size} barang.`);

const rows = todo.map(p => {
  const id = existing.get(p.sku.toUpperCase());
  return {
    ...(id ? { id } : {}),
    no: p.sku,
    name: p.name.trim().slice(0, 100),
    itemType: 'INVENTORY',
    itemCategoryName: (p.category || 'Umum').trim(),
    unit1Name: (p.unit || 'Unit').trim(),
    unitPrice: Math.max(0, Math.round(p.base_price || 0)),
    tax1Name: PPN_TAX_NAME,
  };
});
const creating = rows.filter(r => !('id' in r)).length;
console.log(`Akan dibuat baru: ${creating}, diperbarui: ${rows.length - creating}.`);

if (DRY) {
  console.log('Contoh (mode --dry, tidak ada yang dikirim):', rows.slice(0, 3));
  process.exit(0);
}

// 3. Send in batches of 100; report every row Accurate rejects.
let ok = 0;
const failed: string[] = [];
for (let i = 0; i < rows.length; i += BATCH) {
  const batch = rows.slice(i, i + BATCH);
  try {
    const res = await ac.call<unknown>('POST', 'item/bulk-save', { data: batch });
    const results = Array.isArray(res.d) ? (res.d as { s?: boolean; d?: unknown }[]) : [];
    if (results.length === batch.length) {
      results.forEach((r, j) => (r.s === false ? failed.push(`${batch[j].no}: ${[r.d].flat().join('; ')}`) : ok++));
    } else {
      ok += batch.length;
    }
  } catch (e) {
    // The whole batch was refused; record why for every code in it.
    const body = (e as { body?: { d?: unknown } }).body;
    const per = Array.isArray(body?.d) ? (body!.d as { s?: boolean; d?: unknown }[]) : null;
    if (per && per.length === batch.length && per.every(x => typeof x === 'object')) {
      per.forEach((r, j) => (r.s === false ? failed.push(`${batch[j].no}: ${[r.d].flat().join('; ')}`) : ok++));
    } else {
      batch.forEach(b => failed.push(`${b.no}: ${(e as Error).message}`));
    }
  }
  process.stdout.write(`\r  terkirim ${Math.min(i + BATCH, rows.length)}/${rows.length} · berhasil ${ok} · gagal ${failed.length}`);
}
console.log('');
if (failed.length) {
  console.log(`\n${failed.length} barang gagal:`);
  failed.slice(0, 30).forEach(f => console.log('  - ' + f));
  if (failed.length > 30) console.log(`  … dan ${failed.length - 30} lainnya`);
  process.exitCode = 1;
}
console.log(`\nSelesai: ${ok} barang masuk ke Accurate.`);
