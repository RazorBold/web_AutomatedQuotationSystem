# Dokumentasi Integrasi API Accurate Online
**Project:** web_AutomatedQuotationSystem · kode: `src/utils/accurate.ts` (tanda tangan, mapping), `api/_lib/accurate.ts` (klien server), `scripts/accurate-test.ts` (uji koneksi)
**Sumber:** Area Developer Accurate (`account.accurate.id/developer/api-docs.do`) — API Dasar v1.0.0, API Accurate v1.0.1 (diambil 26 Nov 2026)

---

## 1. Gambaran Arsitektur

Accurate punya **2 server** yang berbeda:

| Server | Base URL | Fungsinya |
|---|---|---|
| **Akun (API Dasar)** | `https://account.accurate.id` | Login/OAuth, daftar database (Data Usaha), buka database, info token |
| **Data (API Accurate)** | `https://{host}/accurate` — contoh `https://zeus.accurate.id/accurate` | Semua data bisnis: customer, item, penawaran, faktur, dst. |

`{host}` **tidak tetap** — tiap Data Usaha bisa di server berbeda. Host didapat dari API Dasar (lihat §3).

Format URL endpoint data: `{host}/accurate/api/{modul}/{aksi}.do`
Contoh: `https://zeus.accurate.id/accurate/api/sales-quotation/save.do`

Semua response berbentuk JSON:
```json
{ "s": true, "d": { ... } , "sp": { "page":1, "pageSize":20, "pageCount":5, "rowCount":97 } }
```
- `s` = sukses (true/false)
- `d` = data (atau array pesan error kalau `s:false`)
- `sp` = info paging (hanya di `list.do`)

> ⚠️ **Jangan panggil API Accurate langsung dari browser (frontend).** Token & secret akan bocor. Semua panggilan harus lewat backend web kamu (Node/Flask), frontend cukup memanggil backend.

---

## 2. Dua Metode Otorisasi

Accurate mendukung 2 cara. Untuk Automated Quotation System (1 perusahaan, server-to-server) **direkomendasikan API Token**.

| | **API Token** (rekomendasi) | **OAuth 2.0** |
|---|---|---|
| Cocok untuk | Integrasi internal 1 database | Aplikasi yang dipakai banyak user/perusahaan (Accurate Store) |
| Login user | Tidak perlu | User harus klik "Izinkan" di halaman Accurate |
| Kredensial | API Token + Signature Secret | Client ID + Client Secret → access_token + refresh_token |
| Header tiap request | `Authorization: Bearer <API_TOKEN>`<br>`X-Api-Timestamp`<br>`X-Api-Signature` | `Authorization: Bearer <access_token>`<br>`X-Session-ID` |
| Terikat ke | 1 database (Data Usaha) | User; pilih database via `open-db` |

### 2a. API Token
Header wajib:
| Header | Isi |
|---|---|
| `Authorization` | `Bearer <API_TOKEN>` |
| `X-Api-Timestamp` | Waktu request, format `dd/MM/yyyy HH:mm:ss` (contoh `26/11/2026 14:05:09`) atau ISO 8601. Portal selalu menulis jam **WIB**, karena server Vercel berjalan di UTC |
| `X-Api-Signature` | `Base64( HMAC-SHA256( key = SIGNATURE_SECRET, message = nilai X-Api-Timestamp ) )` |

Cara mendapatkan host database: `POST https://account.accurate.id/api/api-token.do` dengan 3 header di atas → response berisi info database termasuk `host`. Simpan host, lalu panggil `{host}/accurate/api/...` dengan header yang sama.

### 2b. OAuth 2.0 (alur lengkap)
1. **Daftarkan aplikasi** di Area Developer → menu *Aplikasi* → *Tambah Aplikasi Baru* → dapat `Client ID`, `Client Secret`, isi `Redirect URI`.
2. **Arahkan user** ke:
   `https://account.accurate.id/oauth/authorize?client_id=XXX&response_type=code&redirect_uri=YYY&scope=customer_view item_view sales_quotation_save sales_quotation_view`
3. User login & setuju → Accurate redirect ke `redirect_uri?code=ZZZ`.
4. **Tukar code jadi token**: `POST https://account.accurate.id/oauth/token`
   Header `Authorization: Basic base64(clientId:clientSecret)`, body form: `grant_type=authorization_code&code=ZZZ&redirect_uri=YYY` → dapat `access_token`, `refresh_token`, `expires_in`.
5. **Pilih database**: `GET /api/db-list.do` → ambil `id` → `GET /api/open-db.do?id=<id>` → dapat `host` + `session`.
6. **Panggil API data**: `{host}/accurate/api/...do` dengan `Authorization: Bearer <access_token>` dan `X-Session-ID: <session>`.
7. Token kedaluwarsa → `POST /oauth/token` dengan `grant_type=refresh_token&refresh_token=...`. Session database expired → `GET /api/db-refresh-session.do?id=&session=`.

### Scope (hak akses)
Pola scope: `<nama_modul_pakai_underscore>_<view|save|delete>`. Contoh: `sales_quotation_view`, `sales_quotation_save`, `customer_view`, `item_view`, `access_privilege_view`.
Untuk API Token, hak akses dicentang saat membuat token. Untuk OAuth, diminta di parameter `scope`.

---

## 3. API Dasar — `https://account.accurate.id/api/...`

| Method | Endpoint | Fungsi | Parameter wajib |
|---|---|---|---|
| GET | `/api/approved-scope.do` | Daftar scope OAuth yang disetujui untuk token ini | – |
| GET | `/api/auth-info.do` | Info user dari token | – |
| GET | `/api/userinfo.do` | OAuth2 claim user | – |
| GET | `/api/db-list.do` | Daftar Data Usaha yang bisa diakses | – |
| GET | `/api/db-detail.do` | Detail database | `id` |
| GET | `/api/db-status.do` | Status database | `id` |
| GET | `/api/open-db.do` | Buka database → `host` + `session` | `id` |
| GET | `/api/db-check-session.do` | Cek session masih valid | `session` |
| GET | `/api/db-refresh-session.do` | Cek & ganti session jika tidak valid | `id`, `session` |
| GET | `/api/webhook-history.do` | Riwayat webhook ≤ 1 bulan | `from`, `to` |
| GET | `/api/webhook-renew.do` | Perpanjang masa aktif webhook | – |
| POST | `/api/api-token.do` | (Metode API Token) info database & host milik token | – |

---

## 4. Pola Umum Endpoint Data

Hampir semua modul punya 5 aksi standar:

| Aksi | Method | Scope | Keterangan |
|---|---|---|---|
| `list.do` | GET | `_view` | Daftar data + filter + paging |
| `detail.do` | GET | `_view` | Detail 1 data. Param `id` (wajib) atau `number`/`no` |
| `save.do` | POST | `_save` | Buat baru; kalau kirim `id` → edit |
| `bulk-save.do` | POST | `_save` | Simpan banyak sekaligus (maks 100 data/request) — param `data[n].field` |
| `delete.do` | DELETE | `_delete` | Hapus. Param `id` |

### 4a. Parameter `list.do`
| Parameter | Tipe | Keterangan |
|---|---|---|
| `fields` | String | Field yang ditampilkan, dipisah koma. Cth `id,number,transDate,customer`. Daftar field lihat response `detail.do` |
| `sp.page` | Integer | Halaman, mulai 1 |
| `sp.pageSize` | Integer | Jumlah per halaman (default 20) |
| `sp.sort` | String | Urutan, cth `transDate\|desc` |
| `filter.<field>.op` | Operator | Default `EQUAL` |
| `filter.<field>.val[n]` | String | Nilai filter; untuk BETWEEN pakai `val[0]` & `val[1]` |
| `filter.keywords.op` / `.val` | | Pencarian kata kunci |
| `lastUpdateFilter` | String | Data yang berubah sejak waktu tertentu (`25/07/2015 14:38:45`) |
| ~~`keywords`~~ | | **Usang**, ganti `filter.keywords` |

**Operator filter:** `EQUAL, NOT_EQUAL, CONTAIN (khusus string), GREATER_THAN, GREATER_EQUAL_THAN, LESS_THAN, LESS_EQUAL_THAN, BETWEEN, NOT_BETWEEN, EMPTY, NOT_EMPTY`

Contoh — penawaran bulan November:
```
GET {host}/accurate/api/sales-quotation/list.do?fields=id,number,transDate,customer,totalAmount
    &filter.transDate.op=BETWEEN&filter.transDate.val[0]=01/11/2026&filter.transDate.val[1]=30/11/2026
    &sp.page=1&sp.pageSize=50&sp.sort=transDate|desc
```

### 4b. Format data
- **Tanggal:** `dd/MM/yyyy` (cth `26/11/2026`)
- **Body POST:** `application/x-www-form-urlencoded`. Array/objek ditulis dengan notasi index: `detailItem[0].itemNo=BRG-001&detailItem[0].quantity=2`
- **Hapus baris detail saat edit:** kirim `detailItem[n].id=<id>` + `detailItem[n]._status=delete`

---

## 5. Endpoint Utama untuk Automated Quotation System

### 5a. Penawaran Penjualan — `/api/sales-quotation`
| Aksi | Method | Scope | Param |
|---|---|---|---|
| list | GET | sales_quotation_view | `fields, filter, sp` |
| detail | GET | sales_quotation_view | `id`* atau `number` |
| save | POST | sales_quotation_save | lihat tabel di bawah |
| bulk-save | POST | sales_quotation_save | `data[n].*`* |
| delete | DELETE | sales_quotation_delete | `id`*, `number` |

**Field `save.do` (header)** — `*` = wajib
| Field | Tipe | Keterangan |
|---|---|---|
| `customerNo`* | String | No. pelanggan (dari `customer/list.do`) |
| `detailItem[n]`* | List | Baris barang (tabel berikut) |
| `transDate` | Date | Tanggal penawaran `dd/MM/yyyy` |
| `number` | String | No. penawaran (kosong = auto-number) |
| `typeAutoNumber` | Long | ID format penomoran (`auto-number/list.do`) |
| `id` | Long | Isi jika ingin **edit** penawaran yang ada |
| `branchId` / `branchName` | | Cabang |
| `currencyCode` | String | Mata uang (cth `IDR`) |
| `description` | String | Keterangan |
| `toAddress` | String | Alamat tujuan |
| `paymentTermName` | String | Syarat pembayaran (cth `Net 30`) |
| `shipmentName` | String | Pengiriman |
| `fobName` | String | FOB |
| `taxable` | Boolean | Kena pajak |
| `inclusiveTax` | Boolean | Harga sudah termasuk pajak |
| `cashDiscount` / `cashDiscPercent` | Money / String | Diskon faktur |
| `contactInfoKeywords` | String | Kontak pelanggan |
| `detailExpense[n]` | List | Biaya tambahan (`accountNo`, `expenseAmount`, …) |

**Field `detailItem[n]`**
| Field | Tipe | Keterangan |
|---|---|---|
| `itemNo`* | String | Kode barang/jasa |
| `unitPrice`* | Money | Harga satuan |
| `quantity` | Money | Jumlah |
| `itemUnitName` | String | Satuan (cth `PCS`) |
| `itemDiscPercent` / `itemCashDiscount` | | Diskon per baris (`"10"` atau `"10+5"`) |
| `detailName` | String | Nama barang (override) |
| `detailNotes` | String | Catatan baris |
| `useTax1` / `useTax2` / `useTax3` | Boolean | Pakai pajak 1/2/3 (PPN, dll.) |
| `departmentName`, `projectNo` | String | Departemen / proyek |
| `salesmanListNumber[]` | String[] | No. penjual |
| `dataClassification1Name..10Name` | String | Klasifikasi |
| `id`, `_status` | | Untuk edit / hapus baris |

**Filter `list.do`:** `branchId, branchName, currencyId, customerNo, keywords, lastUpdate, number, status, transDate`
**Status:** `DRAFT, WAITING, QUEUE, PROCEED, CLOSED, REJECTED, UNAPPROVED`

Contoh request:
```http
POST {host}/accurate/api/sales-quotation/save.do
Content-Type: application/x-www-form-urlencoded

customerNo=C.00001&transDate=26/11/2026&description=Penawaran IoT Tracker
&detailItem[0].itemNo=GPS-01&detailItem[0].quantity=10&detailItem[0].unitPrice=1500000&detailItem[0].useTax1=true
&detailItem[1].itemNo=JASA-INST&detailItem[1].quantity=1&detailItem[1].unitPrice=2000000
```

### 5b. Data pendukung
| Kebutuhan di web | Endpoint | Wajib saat `save` |
|---|---|---|
| Dropdown pelanggan | `GET /api/customer/list.do?fields=id,customerNo,name` | `name`, `transDate` |
| Tambah pelanggan baru | `POST /api/customer/save.do` | |
| Katalog barang | `GET /api/item/list.do?fields=id,no,name,unitPrice` | `name`, `itemType`, `itemCategoryName`, `unit1Name` |
| Harga jual barang | `GET /api/item/get-selling-price.do?no=…` (opsional `priceCategoryName, branchName, currencyCode, effectiveDate, discountCategoryName`) | |
| Cek stok | `GET /api/item/get-stock.do?no=…&warehouseName=…` | |
| Satuan | `/api/unit/list.do` | |
| Pajak | `/api/tax/list.do` | |
| Syarat bayar | `/api/payment-term/list.do` | |
| Cabang | `/api/branch/list.do` | |
| Penjual | `/api/employee/list.do` | |
| Kategori harga | `/api/price-category/list.do` | |
| Penomoran | `/api/auto-number/list.do` | |
| Lanjut jadi pesanan | `POST /api/sales-order/save.do` | |
| Lanjut jadi faktur | `POST /api/sales-invoice/save.do` | |

---

## 6. Daftar Lengkap Modul API Accurate (71 modul)

Base: `{host}/accurate/api/<modul>/<aksi>.do`. Aksi bertanda ⚠️ sudah usang.

| Modul | Aksi |
|---|---|
| access-privilege | detail, list |
| account-budget-target | delete, detail, list, save |
| auto-number | list |
| bank-transfer | bulk-save, delete, detail, list, save |
| bill-of-material | delete, detail, list, save |
| bom-process-category | delete, list |
| branch | bulk-save, delete, detail, list, save |
| currency | bulk-save, delete, detail, exchange-rate, fiscal-rate, list, save |
| customer | bulk-save, delete, detail, list, save |
| customer-category | bulk-save, delete, detail, list, save |
| customer-claim | bulk-save, delete, detail, list, save |
| data-classification | bulk-save, delete, list, save |
| delivery-order | bulk-save, delete, detail, list, save |
| department | bulk-save, delete, detail, list, save |
| employee | delete, detail, list, save |
| exchange-invoice | bulk-save, delete, detail, list, save |
| expense | bulk-save, delete, detail, list, save |
| finished-good-slip | bulk-save, delete, detail, list, save |
| fixed-asset | delete, detail, list |
| fob | bulk-save, delete, detail, list, save |
| freeonboard ⚠️ | (usang — pakai `fob`) |
| glaccount | bulk-save, delete, detail, get-balance, get-bs-account-amount, get-pl-account-amount, list, mutation, save |
| item | bulk-save, delete, detail, get-nearest-cost, get-selling-price, get-stock, list, list-stock, save, search-by-item-or-sn, search-by-no-upc, stock-mutation-history, vendor-price |
| item-adjustment | bulk-save, delete, detail, list, save, save-target-quantity |
| item-brand | delete, detail, list, save |
| item-category | bulk-save, delete, detail, list, save |
| item-transfer | bulk-save, delete, detail, list, save |
| job-order | bulk-save, delete, detail, list, save |
| journal-voucher | bulk-save, delete, detail, list, save |
| manufacture-order | delete, detail, list, save |
| material-adjustment | bulk-save, delete, detail, list, save |
| material-slip | bulk-save, delete, detail, list, save |
| other-deposit | bulk-save, delete, detail, list, save |
| other-payment | bulk-save, delete, detail, list, save |
| payment-term | bulk-save, delete, detail, list, save |
| pos/customer | save |
| pos/item | save |
| pos/transaction | save |
| preferences | detail, save |
| price-category | detail, list, save |
| process-stages | delete, detail, list, save |
| project | bulk-save, delete, detail, list, save |
| purchase-invoice | bulk-save, create-down-payment, delete, detail, list, save |
| purchase-order | bulk-save, delete, detail, list, manual-close-order, save |
| purchase-payment | bulk-save, delete, detail, list, save |
| purchase-requisition | bulk-save, delete, detail, list, save |
| purchase-return | bulk-save, delete, detail, list, save |
| receive-item | bulk-save, delete, detail, list, save |
| report | serial-number-mutation, serial-number-per-warehouse, stock-mutation-summary |
| roll-over | bulk-save, delete, detail, list, save |
| sales-checkin | detail, list |
| sales-invoice | bulk-save, create-down-payment, delete, detail, detail-invoice, list, save |
| sales-order | bulk-save, delete, detail, list, manual-close-order, save |
| **sales-quotation** | bulk-save, delete, detail, list, save |
| sales-receipt | bulk-save, delete, detail, list, save |
| sales-return | bulk-save, delete, detail, list, save |
| salesman-commission | detail, list |
| sellingprice-adjustment | delete, detail, list, save |
| shipment | bulk-save, delete, detail, list, save |
| standard-product-cost | delete, detail, list, save |
| stock-opname-order | bulk-save, delete, detail, list, save |
| stock-opname-result | bulk-save, delete, detail, list, save |
| tax | bulk-save, delete, detail, list, save |
| unit | bulk-save, delete, detail, list, save |
| vendor | bulk-save, delete, detail, list, save |
| vendor-category | bulk-save, delete, detail, list, save |
| vendor-claim | bulk-save, delete, detail, list, save |
| vendor-price | bulk-save, delete, detail, list, save |
| warehouse | delete, detail, list, save |
| wo-pic | delete, list, save |
| work-order | delete, detail, list, save, work-order-detail |

Detail field tiap modul: buka `account.accurate.id/developer/api-docs.do` → klik nama modul.

---

## 7. Checklist Yang Dibutuhkan Sebelum Bisa Konek

Hasil pengecekan akun developer (26 Nov 2026): **belum ada aplikasi terdaftar** di menu *Aplikasi*.

- [ ] Akun Accurate Online yang punya **Data Usaha** (database) aktif — bisa database trial/demo untuk uji coba
- [ ] **Pilih metode:**
  - **API Token** → di Accurate Online buat API Token untuk Data Usaha tsb, centang hak akses (minimal: customer view, item view, sales quotation view/save/delete). Catat **API Token** dan **Signature Secret**.
  - **OAuth** → Area Developer → *Aplikasi* → *Tambah Aplikasi Baru*, isi Redirect URI (cth `http://localhost:3000/accurate/callback`). Catat **Client ID** & **Client Secret**.
- [ ] Isi `ACCURATE_API_TOKEN` dan `ACCURATE_SIGNATURE_SECRET` di `.env.local` (lihat `.env.example`) — **jangan commit ke Git**, dan isi juga di Vercel
- [ ] Jalankan `npm run accurate:test` → harus lolos: host ditemukan → list pelanggan → list barang → list Pesanan Penjualan. Tes tulis: `npm run accurate:test -- --write`
- [ ] Jam server sinkron (NTP) — timestamp yang meleset bikin signature ditolak
- [ ] Data master di Accurate sudah ada: minimal 1 pelanggan & 1 barang

---

## 8. Error Umum

| Gejala | Penyebab | Solusi |
|---|---|---|
| `X-Api-Signature` required / invalid | Header tidak dikirim / secret salah / timestamp beda dengan yang ditandatangani | Pakai nilai timestamp yang **sama persis** untuk header & HMAC |
| 401 / token invalid | Token kedaluwarsa / dicabut | API Token: buat ulang. OAuth: refresh token |
| Scope tidak diizinkan | Hak akses belum dicentang | Tambah scope/hak akses lalu buat ulang token |
| Session tidak valid (OAuth) | `X-Session-ID` expired | `db-refresh-session.do` atau `open-db.do` lagi |
| `s:false`, `d:["… tidak ditemukan"]` | `customerNo`/`itemNo` salah | Ambil kode dari `list.do` dulu |
| Gagal saat dipanggil dari browser (CORS) | Dipanggil dari frontend | Pindahkan ke backend |

---

## 9. Catatan yang masih terbuka (cek sebelum dipakai dengan data asli)

- [ ] **PPN**: Accurate memakai PPN 12% penuh, portal menghitung 11% (12% × DPP 11/12). Total Pesanan Penjualan di Accurate jadi sedikit lebih besar dari surat penawaran. DPP per barang di Accurate hanya boleh 10/20/30/40/100%, jadi DPP 11/12 perlu diatur bagian keuangan (cek Preferensi → Pajak di Accurate).
- [ ] **Biaya tambahan** (ongkir, jasa pasang, lainnya) belum ikut ke Pesanan Penjualan; portal menampilkan peringatan. Perlu 1–2 barang jenis jasa di Accurate (mis. `JASA-KIRIM`, `JASA-PASANG`) lalu dipetakan di `salesOrderFromQuotation`.
- [ ] **Kunci Accurate** (`ACCURATE_API_TOKEN`, `ACCURATE_SIGNATURE_SECRET`) yang terpasang sempat terkirim lewat chat saat setup. Buat ulang keduanya sebelum dipakai untuk data asli, lalu ganti di `.env.local` dan Vercel.
- [ ] Data uji di Accurate: pelanggan "PT Contoh Uji" (C.00001), "Koperasi Karyawan Sejahtera" (C.00003) dan SO.2026.11.00008 dari penawaran contoh 0006/ISM.
