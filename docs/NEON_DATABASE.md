# Koneksi Neon untuk Lajur

Lajur memakai Neon Postgres untuk pencocokan rekaman sintetis dan kontribusi foto pelatihan. Hubungkan Neon ke proyek Vercel agar server Next.js menerima `DATABASE_URL`. Kode memakai driver HTTP `@neondatabase/serverless`.

## Cakupan

- `POST /api/verify` membaca `lajur.vehicle_records` langsung dari Neon. Pencocokan tidak lagi bergantung pada backend Python.
- `GET /api/database/health` memeriksa tabel yang benar-benar dipakai aplikasi, lalu mengembalikan status, provider, sumber sintetis, dan jumlah rekaman. Tidak mengembalikan kredensial atau daftar kendaraan.
- UI menampilkan status Neon terpisah dari koneksi server OCR/video. Tabel modul di halaman eksperimen memakai status database aktual.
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

## Validasi

Pencocokan memerlukan NRKB lengkap dan konfirmasi boolean dari pengguna. Nomor yang belum valid, belum dikonfirmasi, atau di luar DK tidak menyebabkan lookup database. Query memakai parameter, bukan menggabungkan input ke SQL. Kegagalan database menghasilkan 503 dan tidak diperlakukan sebagai kendaraan tidak ditemukan.

Tanggal menggunakan hari di Bali (Asia/Makassar). PKB tahunan, pengesahan tahunan, dan STNK dihitung secara terpisah. Semua hasil tetap bertanda `NEON_SYNTHETIC_DATABASE` dan `official: false`.

`npm run test:database` memeriksa bentuk input, konfirmasi, format pelat, sumber hasil, mismatch atribut, batas tanggal Bali, pemisahan status administrasi, dan kegagalan database. Tes OCR tetap tersedia melalui `npm run test:ocr`.
