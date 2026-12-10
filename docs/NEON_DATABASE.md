# Koneksi Neon untuk Lajur

Lajur memakai Neon Postgres untuk pencocokan rekaman sintetis dan kontribusi foto pelatihan. Hubungkan Neon ke proyek Vercel agar server Next.js menerima `DATABASE_URL`. Kode memakai driver HTTP `@neondatabase/serverless`.

## Cakupan

- `POST /api/verify` membaca `lajur.vehicle_records` langsung dari Neon. Pencocokan tidak lagi bergantung pada backend Python.
- `GET /api/database/health` memeriksa tabel yang benar-benar dipakai aplikasi, lalu mengembalikan status, provider, sumber sintetis, dan jumlah rekaman. Tidak mengembalikan kredensial atau daftar kendaraan.
- UI dan tabel modul di halaman eksperimen menampilkan status database aktual.
- `POST /api/photo-contributions` menerima kontribusi dari mode **Foto satu kendaraan** setelah pengguna memilih kelas kendaraan dan mencentang persetujuan. Aplikasi menyimpan salinan JPG dengan sisi terpanjang hingga 1.600 piksel di Vercel Blob privat.

## Skema dan migrasi

Skema `lajur` memisahkan tabel aplikasi dari tabel lain. `lajur.vehicle_records` memiliki primary key NRKB, jenis kendaraan, merek, model, warna, tiga tanggal administrasi yang terpisah, penanda sumber sintetis, dan waktu pembuatan. Constraint membatasi sumber ke `synthetic` dan format NRKB ke lingkup DK. Tidak ada identitas pemilik atau data pemerintah.

Migrasi menyediakan tiga rekaman fiktif untuk uji pencocokan: DK1234ABC, DK5678XYZ, dan DK9012BUS.

Kode migrasi yang dapat dijalankan ulang ada di `web/scripts/migrate-db.mjs`. Migrasi memakai transaksi dan advisory lock, menolak benturan nama dengan tabel yang tidak memiliki marker Lajur, serta memakai `ON CONFLICT DO NOTHING` agar perubahan pada rekaman lama tidak ditimpa. Migrasi tidak dijalankan otomatis saat build maupun melalui endpoint publik.

Untuk lingkungan lokal atau branch baru:

1. Salin `web/.env.example` ke `web/.env.local` dan isi URL Neon yang sesuai. Jangan commit file tersebut.
2. Gunakan `DATABASE_URL` pooled untuk aplikasi, serta `DATABASE_URL_UNPOOLED` untuk migrasi bila tersedia.
3. Dari `web`, jalankan `npm run db:migrate`, kemudian `npm run dev`.

## Foto kontribusi

Sambungkan satu Blob store privat ke proyek Vercel untuk menyediakan `BLOB_READ_WRITE_TOKEN` atau konfigurasi `BLOB_STORE_ID` dengan OIDC. Migrasi `web/scripts/photo-contributions.sql` membuat tabel `lajur.photo_contributions`.

Tabel mencatat versi model, prediksi dan skor, koreksi kelas, persetujuan, waktu unggah, serta lokasi file privat. Jika satu pengiriman terputus, pengiriman ulang dengan ID yang sama melanjutkan pencatatan tanpa menggandakan foto. Pengiriman baru berstatus `pending`.

Saat menyiapkan data latih, tinjau JPG di dashboard Blob dan pastikan labelnya benar. Cari barisnya di Neon berdasarkan ID kontribusi. Gunakan `sha256` untuk menyaring JPG yang identik. Pilih baris dengan `uploaded_at IS NOT NULL AND review_status = 'approved'` untuk ekspor data pelatihan. Jika ada permintaan penghapusan, pakai ID kontribusi untuk menemukan baris Neon dan file Blob yang terkait.

## Pelatihan ulang dari kontribusi yang disetujui

Buka pintasan **Admin Lajur** di desktop Windows, lalu tempel kode admin pada [halaman Eksperimen Lajur](https://lajur-deteksi-kendaraan.vercel.app/eksperimen#latih-ulang). Tekan **Latih ulang sekarang** dan izinkan browser membuka aplikasi Lajur jika diminta. Laptop perlu tetap menyala dan terhubung ke internet selama proses. Halaman menampilkan status dan hasil macro-F1 serta F1 tiap kelas. Jadwal Codex 19.00 WITA dijeda agar waktu mulai dipilih lewat tombol.

Tombol meneruskan tiket bertanda tangan ke handler Windows `lajur-retrain://`. Handler memverifikasi tiket, mengambil pekerjaan melalui tabel `lajur.retraining_jobs`, lalu menjalankan skrip pelatihan di laptop. Halaman hanya membaca status dan skor dari Neon. Siapkan variabel server `LAJUR_RETRAIN_ADMIN_KEY` dan salinan kunci yang diproteksi Windows di `%LOCALAPPDATA%/Lajur/web-admin.key`. Kredensial database dan Blob memakai konfigurasi lokal pelatihan yang sama.

Untuk membuka panel atau menjalankan pekerjaan dari terminal, gunakan root repo di komputer yang punya salinan arsip Colab dan kredensial lokal yang diproteksi Windows.

```powershell
pwsh -NoProfile -STA -File scripts/lajur-retraining-panel.ps1
pwsh -NoProfile -File scripts/run-lajur-retraining.ps1
pwsh -NoProfile -File scripts/run-lajur-retraining.ps1 -BaselineOnly
```

Perintah pertama mengambil kontribusi yang sudah terunggah, disetujui, dan memiliki persetujuan pelatihan di Neon. Pekerjaan melewati pelatihan saat belum ada foto yang disetujui atau kumpulan masukan sama dengan percobaan terakhir. Perintah kedua mengukur pembanding produksi pada foto uji yang sama.

Foto kontribusi diunduh dari Blob privat ke direktori kerja sementara. Skrip memeriksa ukuran dan hash, menyaring duplikat identik serta gambar yang sangat mirip, lalu memakai label koreksi sebagai label data latih. Manifest Colab tetap mengunci 400 foto validasi dan 399 foto uji. Kandidat MobileNetV3 Small dilatih selama maksimal 20 epoch. Checkpoint dipilih dari macro-F1 validasi. Pencocokan gambar mirip memakai sidik gambar berbasis perbedaan piksel dan tidak mendeteksi seluruh foto yang berasal dari sesi atau adegan yang sama.

Evaluasi memakai ONNX produksi dan ONNX kandidat, dengan masukan 224 × 224 yang sama pada kedua model. Hasil terbit di `artifacts/retraining/<waktu>/comparison.json` dan berisi macro-F1, F1 per kelas, matriks kesalahan, selisih, dan hash file. Status `ready_for_review` berarti macro-F1 naik dan F1 di setiap kelas setidaknya setara. Tinjau laporan dan artefak kandidat sebelum pembaruan produksi. `artifacts/retraining/baseline.json` berisi hasil pembanding awal. File foto kerja sementara dihapus setelah pekerjaan selesai.

## Validasi

Pencocokan memerlukan NRKB lengkap dan konfirmasi boolean dari pengguna. Nomor yang belum valid, belum dikonfirmasi, atau di luar DK tidak menyebabkan lookup database. Query memakai parameter, bukan menggabungkan input ke SQL. Kegagalan database menghasilkan 503 dan tidak diperlakukan sebagai kendaraan tidak ditemukan.

Tanggal menggunakan hari di Bali (Asia/Makassar). PKB tahunan, pengesahan tahunan, dan STNK dihitung secara terpisah. Semua hasil tetap bertanda `NEON_SYNTHETIC_DATABASE` dan `official: false`.

`npm run test:database` memeriksa bentuk input, konfirmasi, format pelat, sumber hasil, mismatch atribut, batas tanggal Bali, pemisahan status administrasi, dan kegagalan database.
