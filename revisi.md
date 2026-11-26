# Revisi Portal Penawaran Agusta

Daftar revisi dari tim Agusta: status, keputusan/data yang dibutuhkan, dan langkah pengerjaan.
Update file ini setiap ada progres (centang `[x]`, ubah status, isi kolom keputusan).

**Legenda status:** ✅ Selesai · 🟡 Sebagian · 🔨 Dikerjakan · ⏳ Menunggu keputusan/data · ❌ Belum

_Terakhir diperbarui: 18 Nov 2026 — Tahap 1–4 selesai; tinggal uji dengan data asli supplier (Q9, Q10) dan konfirmasi usulan default_

---

## Ringkasan

| ID | Revisi | Untuk | Status | Tahap | Menunggu |
|---|---|---|---|---|---|
| R1 | Nomor telepon customer opsional | Sales | ✅ Selesai | 1 | — |
| R2 | Segmen customer opsional | Sales | ✅ Selesai | 1 | Konfirmasi Q2 (pakai usulan default) |
| R3 | Diskon custom diisi Sales | Sales | ✅ Selesai | 1 | Konfirmasi Q3 (pakai usulan default) |
| R4 | Centang tampil/sembunyikan PPN & Diskon di PDF | Sales Support | ✅ Selesai | 1 | Konfirmasi Q4 (pakai usulan default) |
| R5 | Revisi penawaran yang sudah jadi | Sales Support | ✅ Selesai | 2 | Konfirmasi Q5 (pakai usulan default) |
| R6 | Biaya tambahan jasa pasang & ongkir | Sales Support | ✅ Selesai | 2 | Konfirmasi Q6 (pakai usulan default) |
| R7 | Eskalasi ke Management (diskon di luar standar & harga custom khusus) | Sales Support | ✅ Selesai | 2 | Konfirmasi sisa Q7 |
| R8 | Analisa lama penawaran | Management | ✅ Selesai | 3 | Konfirmasi Q8 (pakai usulan default) |
| R9 | Update harga dari PDF supplier ke master data | General | ✅ Selesai | 4 | **Uji dengan price list asli supplier (Q9)** |
| R10 | Produk custom dicari ke website supplier (selain e-commerce) | General | ✅ Selesai | 4 | **Daftar website supplier dari Agusta (Q10)** |
| R11 | "Target harga per unit" diganti **Pagu / anggaran** | Sales | ✅ Selesai | 2 | Konfirmasi Q11 (pakai usulan default) |
| R12 | Aturan diskon **per merek** (bukan per segmen) | Sales Support | ✅ Selesai | 2 | **Angka diskon per merek dari Agusta (Q12)** — sekarang angka sementara |
| R13 | Sales update perkembangan penawaran **seminggu sekali** | Sales | ✅ Selesai | 3 | Konfirmasi Q13 (pakai usulan default) |
| R14 | Analisis **success rate** penawaran | Management | ✅ Selesai | 3 | Konfirmasi Q14 (pakai usulan default) |

**Progres:** 14 dari 14 selesai (Tahap 1–4). Sisa: uji R9/R10 dengan data asli supplier, angka diskon per merek (Q12), dan konfirmasi usulan default.

---

## Alur kerja yang diminta Agusta (masukan ke-2)

1. **Sales** menginput pengajuan barang yang ingin dibuatkan penawaran.
2. **Sales Support** menerima dan memproses pengajuan.
3. **Eskalasi Management** (hanya kasus tertentu): bila ada **diskon tambahan di luar standar** atau **barang custom yang harganya perlu dihitung khusus**, Sales Support **meneruskan** pengajuan ke Management untuk perhitungan harga dan approval.
4. Setelah disetujui Management, **Sales Support** membuat dokumen penawaran final dan meneruskannya ke Sales.
5. **(R13)** Setelah penawaran terkirim, Sales meng-update perkembangannya **seminggu sekali** sampai menang/kalah.
6. **(R14)** Management melihat **success rate** penawaran.

---

## Detail per revisi

### R1 — Nomor telepon customer opsional
- **Hasil:** ✅ nomor telepon customer opsional. Bila diisi, tercetak di surat & PDF (“Telp. …”); bila kosong tidak dicetak.
- **Butuh dari Agusta:** —
- **Langkah:**
  - [x] Hapus validasi wajib nomor telepon di wizard
  - [x] PDF & pratinjau surat: tampilkan telepon hanya bila diisi
  - [x] Uji: ajukan penawaran tanpa nomor telepon

### R2 — Segmen customer opsional
- **Hasil:** ✅ pilihan **Tidak ditentukan** (default). Tanpa segmen: tidak ada saran diskon otomatis, Sales mengisi diskon sendiri; batas tanpa persetujuan khusus 5%. Laporan margin punya kelompok **Tanpa segmen**.
- **Butuh dari Agusta:** Q2
- **Langkah:**
  - [x] Tambah opsi segmen kosong di wizard (data & database)
  - [x] Aturan saran diskon saat segmen kosong (usulan default Q2)
  - [x] Laporan margin: kelompok "Tanpa segmen"
  - [x] Uji wizard, review, laporan

### R3 — Diskon custom diisi Sales
- **Hasil:** ✅ diskon per item bisa diketik dalam **%** atau **Rp per unit** (tombol % / Rp). Ada **Diskon tambahan (Rp)** untuk seluruh penawaran, dipotong sebelum PPN. Keduanya bisa diisi Sales dan disesuaikan Sales Support saat review; tercetak di surat & PDF dan ikut dihitung di margin.
- **Butuh dari Agusta:** Q3
- **Langkah:**
  - [x] Input diskon Rupiah per item (dikonversi otomatis ke %)
  - [x] Diskon total penawaran (sebelum PPN)
  - [x] Tampil di review Sales Support, PDF, perhitungan margin
  - [x] Uji perhitungan subtotal, PPN, total

### R4 — Centang tampil/sembunyikan PPN & Diskon di PDF
- **Hasil:** ✅ dua centang **Tampilan di PDF** di layar review Sales Support, disimpan per penawaran.
  - *Tampilkan PPN* tidak dicentang → baris PPN hilang, total ditulis **“Total (belum termasuk PPN)”**, syarat & ketentuan berbunyi *“Harga belum termasuk PPN”*, dan pesan WhatsApp memakai total sebelum PPN.
  - *Tampilkan diskon* tidak dicentang → kolom diskon hilang, harga satuan langsung harga setelah diskon item. Diskon tambahan tetap tertulis.
- **Butuh dari Agusta:** Q4
- **Langkah:**
  - [x] Simpan pengaturan tampilan per penawaran (database)
  - [x] Centang di layar review Sales Support
  - [x] PDF, pratinjau, dan pesan WhatsApp mengikuti pengaturan
  - [x] Uji kombinasi tampilan, total tetap benar

### R5 — Revisi penawaran yang sudah jadi
- **Kondisi sekarang:** revisi hanya untuk penawaran berstatus *Perlu revisi*. Penawaran yang sudah *Disetujui/Terkirim* tidak bisa diubah.
- **Hasil:** ✅ tombol **Buat revisi** di penawaran yang sudah *Disetujui/Terkirim* (Sales pemilik & Sales Support). Terbentuk versi baru `QTN-…-R1`, `-R2`, … berisi salinan item, harga, diskon, dan biaya tambahan. Versi lama berstatus **Direvisi (arsip)**, PDF lamanya tetap bisa diunduh, dan kedua versi saling tertaut.
  - Dibuat **Sales** → menjadi *Draf revisi* yang dibuka di wizard, lalu Sales mengajukan ulang.
  - Dibuat **Sales Support** → langsung masuk antrean review.
- **Butuh dari Agusta:** Q5
- **Langkah:**
  - [x] Model data versi revisi (nomor `-Rn`, tautan ke versi sebelumnya)
  - [x] Tombol "Buat revisi" sesuai hak akses (usulan default Q5)
  - [x] Alur review ulang + notifikasi lonceng/WhatsApp
  - [x] Tampilan riwayat versi & PDF lama
  - [x] Uji: revisi dari status Disetujui dan Terkirim

### R6 — Biaya tambahan jasa pasang & ongkir
- **Kondisi sekarang:** penawaran hanya berisi produk katalog.
- **Hasil:** ✅ bagian **Biaya tambahan** (Jasa pasang · Ongkos kirim · Biaya lain + keterangan + jumlah) di keranjang wizard Sales dan di layar review Sales Support. **Kena PPN, tidak kena diskon, tidak dihitung di margin.** Tercetak di surat & PDF di antara total item dan subtotal.
- **Butuh dari Agusta:** Q6
- **Langkah:**
  - [x] Model data baris biaya tambahan (jenis, keterangan, jumlah)
  - [x] Input di layar review Sales Support dan di wizard Sales
  - [x] Perhitungan total, PPN, margin
  - [x] Tampil di PDF
  - [x] Uji perhitungan

### R7 — Diskon/harga custom diteruskan ke Management
- **Kondisi sekarang:** 🟡 Sales Support bisa menyetujui sendiri margin di bawah batas (dengan centang konfirmasi). Belum ada alur persetujuan Management.
- **Rencana (sesuai alur masukan ke-2):** tombol **Teruskan ke Management** di layar review penawaran dan di penetapan harga barang custom. Dipakai Sales Support untuk (a) diskon tambahan di luar standar, (b) barang custom yang harganya perlu dihitung khusus. Sistem juga **menyarankan** eskalasi bila diskon melebihi batas aturan. Status menjadi **Menunggu Management** → Management **menghitung/mengubah harga** lalu menyetujui (atau mengembalikan dengan catatan) → kembali ke Sales Support untuk menerbitkan PDF final ke Sales. Notifikasi lonceng + WhatsApp di setiap perpindahan.
- **Butuh dari Agusta:** Q7
- **Langkah:**
- **Hasil:** ✅ status baru **Menunggu Management**. Sales Support menekan *Teruskan ke Management* (dengan alasan) di penawaran atau barang custom; sistem **menyarankan** eskalasi bila diskon melewati batas aturan merek, margin di bawah batas, atau harga custom melebihi pagu. Management (antrean & lonceng sendiri) bisa mengubah harga/diskon/biaya lalu **Setujui harga** atau **Kembalikan** dengan catatan → kembali ke Sales Support yang menerbitkan PDF final / menyetujui harga custom. Selama menunggu Management, Sales Support tidak bisa mengubah atau menyetujui.
- **Langkah:**
  - [x] Status & riwayat eskalasi (database)
  - [x] Tombol "Teruskan ke Management" + saran otomatis bila diskon di luar standar
  - [x] Antrean & layar hitung harga/approval di akun Management (penawaran + barang custom)
  - [x] Setelah disetujui: kembali ke Sales Support untuk terbitkan PDF final
  - [x] Notifikasi ke Management & balik ke Sales Support
  - [x] Uji tiap alur

### R8 — Analisa lama penawaran
- **Kondisi sekarang:** waktu tiap tahap sudah tercatat di riwayat penawaran, tetapi belum diolah. Laporan yang ada baru margin per Sales & per segmen.
- **Rencana:** bagian baru di **Laporan**: rata-rata & median durasi tiap tahap, per Sales dan per Sales Support, penawaran yang paling lama mengendap, tren per bulan, pencapaian target (SLA).
- **Butuh dari Agusta:** Q8
- **Hasil:** tab **Lama penawaran** di Laporan. Durasi dihitung dalam **jam kerja** (Senin–Jumat 08.00–17.00 WIB, 1 hari kerja = 9 jam): diajukan → keputusan Sales Support, diteruskan → keputusan Management, disetujui → dikirim ke WhatsApp, dan total diajukan pertama → terbit. Rata-rata, median, dan % review ≤ 1 hari kerja; per Sales Support; daftar penawaran yang sedang menunggu (merah bila lewat target).
- **Langkah:**
  - [x] Hitung durasi tiap tahap dari riwayat
  - [x] Tabel di halaman Laporan
  - [x] Daftar penawaran melewati target
  - [x] Uji
  - [ ] Uji dengan data contoh

### R9 — Update harga dari PDF supplier ke master data
- **Kondisi sekarang:** harga & HPP diubah satu per satu di Katalog.
- **Rencana:** **Import price list**: upload Excel/PDF supplier → sistem mencocokkan produk → pratinjau *harga lama → harga baru* → Sales Support konfirmasi → master data terupdate + tercatat riwayatnya.
- **Catatan:** Excel dibaca akurat. PDF tiap supplier formatnya berbeda, perlu dibaca otomatis (bisa dibantu AI, ada biaya per dokumen), dan selalu lewat pratinjau sebelum disimpan.
- **Butuh dari Agusta:** Q9
- **Hasil:** menu **Supplier & HPP** (Sales Support & Management) → **Import price list supplier**: upload **Excel (.xlsx), CSV, atau PDF berisi teks**. Baris dicocokkan ke produk lewat **kode/SKU** (atau nama persis); kolom kode & harga dikenali otomatis dari judul kolom (mis. *Kode Barang*, *Part Number*, *Harga Net/Dealer*) dan bisa dipilih manual. Pratinjau *HPP lama → HPP baru*, selisih %, dan margin di harga jual sekarang; selisih > 50% atau HPP lama kosong **tidak dicentang otomatis**. Baris yang tidak dikenali ditampilkan. Setelah konfirmasi, HPP diperbarui dan **setiap perubahan HPP (import maupun manual di Katalog) tercatat di riwayat**. Sesuai usulan Q9: harga supplier = HPP, harga jual tetap manual.
- **Batasan:** PDF hasil scan (gambar) tidak bisa dibaca; minta Excel/PDF asli. Pembacaan PDF memakai posisi teks (gratis), belum memakai AI; bila format PDF supplier tertentu sulit dibaca, bisa ditambah pembacaan berbantuan AI (ada biaya per dokumen).
- **Langkah:**
  - [ ] Pelajari contoh price list tiap supplier (menunggu file dari Agusta)
  - [x] Import Excel/CSV + pencocokan produk
  - [x] Pembacaan PDF (PDF berisi teks)
  - [x] Layar pratinjau & konfirmasi
  - [x] Riwayat perubahan harga per produk
  - [ ] Uji dengan file asli supplier

### R10 — Produk custom dicari ke website supplier (selain e-commerce)
- **Kondisi sekarang:** 🟡 Riset harga pasar memakai Google Shopping (marketplace). Website supplier hanya muncul bila kebetulan terdaftar di Google Shopping.
- **Rencana:** di panel **Riset harga pasar**, tambah bagian **Website supplier** yang mencari langsung di daftar website supplier (pakai API key Serper yang sudah aktif), ditampilkan terpisah dari marketplace.
- **Butuh dari Agusta:** Q10
- **Hasil:** panel **Riset harga pasar** punya tab **Marketplace** dan **Website supplier**. Tab Website supplier mencari lewat Google (Serper, 1 kredit per pencarian) **hanya di daftar website supplier**; bila daftar masih kosong, mencari di seluruh web **tanpa marketplace** (Tokopedia, Shopee, Bukalapak, Blibli, Lazada, Bhinneka). Hasil menampilkan nama supplier, alamat web, cuplikan, dan harga bila tercantum ("Harga tidak tercantum" bila tidak). **Pakai sebagai acuan** mencatat supplier dan mengisi HPP bila ada harga. Daftar website (maks. 15) diatur di menu **Supplier & HPP**.
- **Langkah:**
  - [x] Daftar website supplier di pengaturan (bisa diubah Sales Support/Management)
  - [x] Pencarian per website supplier
  - [x] Tampil terpisah di panel Riset harga pasar + "Pakai sebagai acuan"
  - [ ] Uji dengan website supplier asli (menunggu daftar dari Agusta)

### R11 — "Target harga per unit" diganti Pagu / anggaran
- **Kondisi sekarang:** form barang custom punya field *Target harga per unit (opsional)*.
- **Hasil:** ✅ field **Pagu / anggaran** (total untuk seluruh jumlah, opsional; per unit dihitung otomatis). Sales Support melihat pagu + indikator **Di bawah pagu / Melebihi pagu** saat menghitung harga; harga jual awal diisi dari pagu per unit. Request lama (target per unit) tetap tampil sebagai pagu.
- **Butuh dari Agusta:** Q11
- **Langkah:**
  - [x] Ubah field & label di form barang custom (dan data lama ikut terbawa)
  - [x] Tampilkan pagu di layar Sales Support + indikator di atas/di bawah pagu
  - [x] Uji

### R12 — Aturan diskon per merek (bukan per segmen)
- **Kondisi sekarang:** aturan diskon (saran %, maks %, margin min.) disusun per **segmen customer** dan jumlah barang.
- **Hasil:** ✅ halaman **Aturan diskon per merek** (+ baris *Semua merek lain*), simulator per merek. Saran & batas diskon di wizard dan batas margin di review mengikuti merek tiap item. Segmen customer kini hanya info & laporan. Merek bisa diedit di Katalog dan terisi otomatis dari spesifikasi produk agusta.co.id. **Angka aturan masih sementara** sampai Agusta mengirim angka per merek (Q12).
- **Catatan data:** produk hasil sinkron agusta.co.id belum punya kolom merek terpisah. Merek diambil dari spesifikasi ("Merek: …") / nama produk, dan bisa dikoreksi di Katalog.
- **Butuh dari Agusta:** Q12
- **Langkah:**
  - [x] Merek di master produk (isi otomatis dari spesifikasi + bisa diedit)
  - [x] Halaman Aturan diskon per merek (+ aturan "merek lainnya")
  - [x] Saran & batas diskon per item mengikuti merek
  - [x] Isi aturan awal (angka sementara)
  - [x] Uji wizard, review, simulator aturan

### R13 — Sales update perkembangan penawaran seminggu sekali
- **Kondisi sekarang:** setelah PDF terkirim, penawaran berhenti di status *Terkirim*. Tidak ada catatan tindak lanjut.
- **Rencana:** di penawaran yang sudah terkirim, Sales mengisi **Update** (status + catatan): *Menunggu keputusan · Negosiasi · Menang (PO) · Kalah · Batal*. Kalah/Batal wajib alasan; Menang mencatat nilai PO. **Pengingat mingguan** (lonceng + WhatsApp) untuk penawaran yang belum di-update 7 hari. Daftar "Perlu update" di Beranda Sales.
- **Butuh dari Agusta:** Q13
- **Hasil:** panel **Perkembangan penawaran** di halaman penawaran yang sudah disetujui/terkirim (Sales pemilik, Sales Support, Management). Penawaran tanpa update 7 hari muncul di Beranda Sales ("Perlu update"), filter *Perlu update* di daftar penawaran, dan badge menu. Pengingat otomatis setiap **Senin 08.00 WIB** (Vercel Cron → lonceng → WhatsApp). Penawaran berhenti dipantau setelah Menang/Kalah/Batal. Buat revisi mereset status.
- **Langkah:**
  - [x] Data update penawaran (status, catatan, nilai PO, alasan) + riwayat
  - [x] Form update di halaman penawaran (Sales)
  - [x] Daftar "Perlu update minggu ini" di Beranda Sales
  - [x] Pengingat mingguan otomatis (lonceng + WhatsApp)
  - [x] Uji

### R14 — Analisis success rate penawaran (Management)
- **Kondisi sekarang:** laporan baru margin per Sales & per segmen.
- **Rencana:** di Laporan: **success rate** (menang ÷ penawaran yang sudah ada hasil), nilai menang vs nilai ditawarkan, per **Sales / merek / segmen / bulan**, alasan kalah terbanyak, dan penawaran yang lama tanpa update. Digabung dengan R8 (lama penawaran).
- **Butuh dari Agusta:** Q14. Datanya berasal dari R13.
- **Hasil:** tab **Success rate** di Laporan. Success rate = Menang ÷ (Menang + Kalah + Batal), ditampilkan per jumlah dan per nilai (nilai PO bila diisi, selain itu nilai penawaran). Per Sales, per merek, per segmen, per bulan terbit; alasan kalah; daftar penawaran tanpa update > 7 hari.
- **Langkah:**
  - [x] Hitung success rate & nilai menang
  - [x] Tabel per Sales, merek, segmen, bulan
  - [x] Alasan kalah & penawaran tanpa update
  - [ ] Uji dengan data contoh

---

## Pertanyaan untuk tim Agusta

Isi kolom **Jawaban** lalu ubah status revisi terkait.

| ID | Pertanyaan | Usulan default | Jawaban |
|---|---|---|---|
| Q2 | Bila segmen kosong, saran diskon pakai aturan apa? | Tanpa saran diskon otomatis, Sales isi sendiri | |
| Q3 | Diskon dalam % saja atau juga Rupiah? Per item saja atau ada diskon total penawaran? | % dan Rupiah per item + diskon total | |
| Q4a | Bila PPN disembunyikan: harga ditampilkan *sudah termasuk PPN* (harga satuan +11%), atau PPN dihilangkan dengan keterangan *"harga belum termasuk PPN"*? | Keterangan "harga belum termasuk PPN" | |
| Q4b | Bila diskon disembunyikan: harga satuan langsung harga setelah diskon (kolom diskon hilang)? | Ya | |
| Q5 | Siapa boleh membuka revisi (Sales / Sales Support / keduanya)? Wajib review ulang? Format nomor? PDF lama disimpan? | Keduanya · wajib review ulang · `QTN-…-R1` · PDF lama diarsipkan | |
| Q6 | Jenis biaya tambahan apa saja? Kena PPN? Kena diskon? Ada tarif standar? Siapa yang boleh menambah? | Jasa pasang, ongkir, lainnya · kena PPN · tidak kena diskon · tanpa tarif standar · Sales & Sales Support | |
| Q7 | ✅ *Terjawab sebagian:* Sales Support yang meneruskan, untuk diskon di luar standar & barang custom yang perlu dihitung khusus; Management menghitung harga & approve. **Sisa:** apakah sistem juga perlu **memaksa** eskalasi (tidak bisa disetujui Sales Support) bila diskon melewati batas? Penerimanya semua user Management atau orang tertentu? | Tidak memaksa, hanya menyarankan · semua user Management | |
| Q8 | Angka apa yang ingin dilihat? Target SLA (mis. review ≤ 1 hari kerja)? Hitung jam kerja saja atau 24 jam? | Durasi tiap tahap + SLA review 1 hari kerja, jam kerja Senin–Jumat | |
| Q9 | Contoh price list 2–3 supplier (PDF asli). Bisa Excel? Kolom kunci pencocokan? Harga supplier = HPP? Harga jual ikut naik otomatis? | Harga supplier = HPP · harga jual tetap manual | |
| Q10 | Daftar website supplier (nama + alamat web). Website-nya mencantumkan harga? | — | |
| Q11 | Pagu/anggaran itu **total** untuk seluruh jumlah barang, atau **per unit**? Wajib atau opsional? | Total untuk seluruh jumlah, opsional (per unit dihitung otomatis) | |
| Q12 | Daftar merek yang punya aturan diskon + angka per merek (saran %, maks %, margin min., per jumlah barang?). Merek yang tidak terdaftar pakai aturan apa? Segmen customer masih dipakai untuk apa pun di diskon? | Aturan per merek + tingkat jumlah · merek lain: saran 0%, maks 5% · segmen hanya info & laporan | |
| Q13 | Pilihan status update yang dipakai? Daftar alasan kalah? Pengingat hari apa? Berapa lama penawaran dipantau (mis. sampai berlaku habis / 3 bulan)? | Menunggu keputusan · Negosiasi · Menang (PO) · Kalah · Batal · alasan: harga, kompetitor, anggaran, spesifikasi, lainnya · pengingat Senin pagi · dipantau sampai menang/kalah/batal | |
| Q14 | Definisi "berhasil": PO diterima saja, atau termasuk menang tender? Dihitung per jumlah penawaran atau per nilai (Rp)? | Berhasil = Menang (PO) · tampil keduanya: per jumlah & per nilai | |

---

## Urutan pengerjaan

| Tahap | Isi | Syarat mulai |
|---|---|---|
| **1. Perubahan cepat** | R1, R2, R4, R3 (tambahan) | Bisa langsung, pakai usulan default bila belum dijawab |
| **2. Alur kerja penawaran** | R11 → R12 → R6 → R7 → R5 | R11/R12/R7 bisa dimulai dengan usulan default; R6 & R5 menunggu Q6 & Q5 |
| **3. Tindak lanjut & laporan** | R13 → R14 → R8 | R13 bisa dimulai dengan usulan default Q13 |
| **4. Integrasi supplier** | R10 → R9 | ✅ Fitur selesai; uji dengan data Q10 (daftar website) dan Q9 (contoh price list) |

**Prasyarat penting:** R5, R7, R8, R13, dan R14 bisa dicoba di mode demo, tetapi baru benar-benar berguna setelah **database pusat (Supabase) dipasang**. Persetujuan Management dan analisa lama penawaran butuh data bersama, bukan data di browser masing-masing. Lihat [docs/backend-setup.md](docs/backend-setup.md).

---

## Log progres

| Tanggal | Revisi | Catatan |
|---|---|---|
| 26 Nov 2026 | — | **PO customer → Accurate Online.** Saat Sales menandai penawaran *Menang*, nomor & tanggal PO wajib diisi; portal langsung membuat **Pesanan Penjualan** di Accurate (pelanggan dicari menurut nama atau dibuat baru, barang memakai kode katalog yang sama, diskon & PPN ikut, No. PO di kolom PO Accurate). Panel baru *Accurate Online* di detail penawaran: status, nomor SO, dan tombol *Kirim ulang* bila gagal. Katalog 2.020 barang sudah dikirim ke Accurate (`npm run accurate:push-items`, aman diulang). Database: migrasi `20261127000000_accurate_po.sql`. Env baru: `ACCURATE_API_TOKEN`, `ACCURATE_SIGNATURE_SECRET`. Diuji: unit test, database (PGlite), dan alur di browser sampai SO terbentuk di Accurate. **Perlu keputusan keuangan:** Accurate memakai PPN 12% penuh, portal 11% (DPP 11/12); biaya tambahan (ongkir/jasa pasang) belum ikut otomatis. |
| 23 Nov 2026 | — | **Produk hanya dari Airtable.** Di *Buat penawaran*, bagian "Dari agusta.co.id" (produk website tanpa harga) dihapus karena membingungkan Sales (terlihat dua daftar barang berbeda). Tombol sinkron dari website di Katalog juga dihapus; katalog cukup *Sinkronkan dari Airtable*. |
| 18 Nov 2026 | — | **Surat penawaran format Agusta** (dari contoh PNWR 0088, 0077, 0007, 0005). Kop PT. Agusta Triasa Semarang; nomor `0001/IP/AG/XI/26` (urut per kode surat Sales per tahun, kode & nomor terakhir diatur Management di menu User); revisi memakai nomor yang sama dengan perihal *Penawaran Harga (Revisi N)*; nama file *PNWR 0001 - Nama Customer - Rev1.pdf*. Menu baru **Format surat** untuk Sales (saat membuat) dan Sales Support (saat review): PPN dipisah / sudah termasuk / belum termasuk, diskon persen / rupiah / disembunyikan (harga nego), keterangan (dengan pilihan cepat), termin pembayaran DP. Jasa pasang, pengiriman, testing dicetak sebagai baris bernomor di tabel, dengan rincian, bisa "Termasuk". Rekening BCA dan tanda tangan Sales tercetak otomatis. Database: migrasi `20261122000000_letter_format.sql`. Diuji: 46 unit test, database (PGlite), dan alur di browser sampai PDF terbit. |
| 18 Nov 2026 | — | **Katalog dari Airtable.** Tombol baru *Sinkronkan dari Airtable* di Katalog produk (Sales Support & Management). Mengambil 2.020 produk Agusta beserta harga jual, merek, kategori, spesifikasi, ukuran, dan foto. Foto disalin ke penyimpanan portal karena link foto Airtable kedaluwarsa. Airtable menjadi acuan harga jual; HPP dan stok tetap di portal. Database: migrasi `20261121000000_airtable_catalog.sql`. Sinkronisasi pertama sudah dijalankan: 2.020 produk masuk, 2.005 punya harga, 1.112 berfoto. Diuji: 44 unit test, database (PGlite), dan alur di browser (sinkron, sinkron ulang tanpa duplikat, Sales memakai produk Airtable di penawaran). Juga diperbaiki: katalog sebelumnya hanya memuat 1.000 produk pertama. |
| 18 Nov 2026 | — | **Supabase aktif di production** (Vercel *Ready*). Link utama tidak lagi mode demo: data tersimpan di database Supabase (Tokyo) dan dibagi ke semua user secara realtime. `CRON_SECRET` diisi, jadi pengingat mingguan Sales (R13) sudah jalan. Login 3 role sudah dicek di link utama. |
| 18 Nov 2026 | — | **Perbaikan dari uji coba live di production** (commit `48079fc`, Vercel *Ready*): tombol *Lanjut tinjau* bisa diklik tanpa scroll sampai bawah; *Aktivitas terakhir* di Beranda diurutkan dari yang terbaru; file `.env` tidak ikut ter-upload saat deploy. Database Supabase (Tokyo) sudah dipasang dan diuji di Preview. Production masih mode demo sampai env Supabase diisi. |
| 18 Nov 2026 | R9, R10 | **Tahap 4 live di production** (commit `ff6c847`, Vercel *Ready*). Menunggu price list & daftar website supplier asli untuk uji akhir. |
| 18 Nov 2026 | R9, R10 | **Tahap 4 selesai.** Menu baru *Supplier & HPP*: import price list (Excel/CSV/PDF teks) dengan pratinjau, riwayat perubahan HPP, daftar website supplier; tab *Website supplier* di riset harga. Database: migrasi `20261120000000_tahap4_supplier.sql`. Diuji: 40 unit test, database (PGlite, termasuk regresi 7 migrasi sebelumnya), dan alur di browser (CSV, Excel, PDF, pencarian supplier dengan layanan tiruan). **Masih perlu file price list & daftar website asli dari Agusta.** |
| 17 Nov 2026 | R13, R14, R8 | **Tahap 3 live di production** (commit `911ee85`, Vercel *Ready*). Pengingat mingguan aktif setelah Supabase dipasang dan `CRON_SECRET` diisi. |
| 17 Nov 2026 | R13, R14, R8 | **Tahap 3 selesai.** Memakai usulan default Q8, Q13, Q14 (mohon dikonfirmasi). Database: migrasi `20261119000000_tahap3_followup.sql`; env baru `CRON_SECRET` untuk pengingat mingguan. Diuji: 33 unit test, database (PGlite, termasuk regresi 6 migrasi sebelumnya), dan alur di browser (Sales update → Management lihat laporan). |
| 17 Nov 2026 | R5, R6, R7, R11, R12 | **Tahap 2 live di production** (commit `2341037`, Vercel *Ready*). Memakai usulan default Q5, Q6, sisa Q7, Q11; **angka aturan diskon per merek masih sementara (Q12)**. Database: migrasi `20261118000000_tahap2_workflow.sql`. Diuji: 28 unit test, database (PGlite, termasuk regresi 5 migrasi sebelumnya), dan alur di browser dengan 3 role. |
| 17 Nov 2026 | R7, R11–R14 | **Masukan ke-2 dari Agusta:** alur eskalasi Management diperjelas (R7, Q7 sebagian terjawab); baru: pagu/anggaran (R11), aturan diskon per merek (R12), update mingguan Sales (R13), analisis success rate (R14). |
| 17 Nov 2026 | R1–R4 | **Tahap 1 live di production** (commit `ed4d730`, Vercel *Ready*): https://agusta-quotation-portal.vercel.app |
| 17 Nov 2026 | R1–R4 | **Tahap 1 selesai.** Memakai usulan default Q2–Q4 (mohon dikonfirmasi tim Agusta). Database: migrasi `20261117000000_quote_options.sql`. Diuji: unit test, database (PGlite), dan alur di browser. |
| 17 Nov 2026 | — | Daftar revisi diterima dan dianalisis. R3 sudah sebagian ada (diskon % per item), R7 sebagian (konfirmasi margin rendah oleh Sales Support), R10 sebagian (riset via Google Shopping). |
