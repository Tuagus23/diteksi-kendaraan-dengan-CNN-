# Lajur — ruang riset kendaraan

Lajur membantu peneliti mendeteksi kendaraan dalam foto dan mengklasifikasikan foto satu kendaraan. Sumber proyek: https://github.com/Tuagus23/diteksi-kendaraan-dengan-CNN-.

## Analisis foto
Unggah foto terlebih dahulu, lalu pilih Cari kendaraan untuk menemukan bus, mobil, motor, dan truk dalam foto. Pilih Foto satu kendaraan untuk memperkirakan jenis bus, mobil, atau motor pada foto yang berfokus pada satu kendaraan. Gunakan JPG, PNG, atau WebP maksimal 10 MB dan 32 megapiksel. Model ONNX diunduh pada penggunaan pertama. Foto mode browser diproses di perangkat pengguna.

Batas skor minimum pada Cari kendaraan dapat diatur dari 10% sampai 90% (bawaan 50%). Setelah analisis, perubahan batas langsung memperbarui kotak dan daftar hasil tanpa menjalankan model ulang. Batas rendah dapat menambah prediksi salah atau kotak berulang. Ekspor JSON mencatat batas yang dipakai dan hanya menyertakan hasil yang ditampilkan.

## Pencocokan sintetis
Buka Cocokkan nomor dengan data contoh. Masukkan nomor pelat (NRKB), centang konfirmasi, lalu tekan Cocokkan data contoh. Tersedia tiga rekaman buatan. Tidak ada koneksi pemerintah, Samsat, data pemilik atau bukti status administrasi dunia nyata.

## Navigasi
- [Foto](/)
- [Eksperimen](/eksperimen)
- [Panduan](/panduan)
- [Protokol lengkap](/RESEARCH.md)

## Database Neon
Pencocokan membaca rekaman penelitian sintetis dari Neon melalui API Next.js. Server Python tidak diperlukan untuk pencocokan ini. Status koneksi database tersedia di web. Setelah klasifikasi, pengguna dapat menyumbangkan foto secara sukarela. Foto dan riwayat pencarian tidak disimpan otomatis. Tidak ada akses data pemerintah atau identitas pemilik.
