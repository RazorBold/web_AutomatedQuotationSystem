/**
 * Accurate Online connection test. Reads ACCURATE_* from .env.local (never printed).
 *   npm run accurate:test            read only: host, customers, items, sales orders
 *   npm run accurate:test -- --write also creates one test Pesanan Penjualan and deletes it again
 */
import { config } from 'dotenv';
import { AccurateClient } from '../api/_lib/accurate.ts';
import { accurateDate } from '../src/utils/accurate.ts';

config({ path: '.env.local', quiet: true });
config({ quiet: true });

const WRITE = process.argv.includes('--write');

async function step<T>(name: string, fn: () => Promise<T>): Promise<T> {
  process.stdout.write(`• ${name} ... `);
  try {
    const r = await fn();
    console.log('OK');
    return r;
  } catch (e) {
    console.log('GAGAL');
    console.log('  ' + (e as Error).message);
    process.exit(1);
  }
}

const c = await step('0. Baca kunci dari .env.local', async () => new AccurateClient());
const host = await step('1. Cari server database (api-token.do)', () => c.resolveHost());
console.log('  host =', host);

type Row = Record<string, any>;
const cust = await step('2. Daftar pelanggan', () => c.list<Row[]>('customer', { fields: 'id,customerNo,name', pageSize: 5 }));
console.log(`  ${cust.sp?.rowCount ?? cust.d.length} pelanggan`, cust.d.slice(0, 3));

const items = await step('3. Daftar barang', () => c.list<Row[]>('item', { fields: 'id,no,name,unitPrice,unit1Name', pageSize: 5 }));
console.log(`  ${items.sp?.rowCount ?? items.d.length} barang`, items.d.slice(0, 3));

const so = await step('4. Daftar Pesanan Penjualan', () => c.list<Row[]>('sales-order', { fields: 'id,number,transDate,customer', pageSize: 5, sort: 'transDate|desc' }));
console.log(`  ${so.sp?.rowCount ?? so.d.length} pesanan`);

if (WRITE) {
  if (!cust.d.length || !items.d.length) {
    console.log('\nTes tulis dilewati: isi minimal 1 pelanggan dan 1 barang di Accurate dulu.');
  } else {
    const saved = await step('5. Buat Pesanan Penjualan uji', () =>
      c.save<Row>('sales-order', {
        customerNo: cust.d[0].customerNo,
        transDate: accurateDate(),
        description: 'TES dari Portal Penawaran Agusta, boleh dihapus',
        detailItem: [{ itemNo: items.d[0].no, quantity: 1, unitPrice: items.d[0].unitPrice || 1000 }],
      })
    );
    const id = (saved.r as Row | undefined)?.id ?? saved.d?.id;
    console.log('  respons:', JSON.stringify(saved).slice(0, 400));
    if (id) await step('6. Hapus pesanan uji', () => c.remove('sales-order', id));
    else console.log('  id pesanan tidak ada di respons; hapus manual di Accurate.');
  }
}

console.log('\n✅ Koneksi Accurate Online siap.');
