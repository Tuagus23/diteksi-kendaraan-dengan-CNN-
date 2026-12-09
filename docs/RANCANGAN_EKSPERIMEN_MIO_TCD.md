# Rancangan eksperimen CNN kustom dan MobileNetV3 Small

## Pertanyaan yang diuji

Apakah MobileNetV3 Small berbobot awal ImageNet mempertahankan keunggulannya atas CNN kustom ketika kedua model berpindah dari arsip proyek ke gambar CCTV MIO-TCD? Ukur selisih macro-F1 antarmodel pada MIO-TCD dan perubahan macro-F1 tiap model antara kedua set uji. Unit evaluasinya satu citra dengan satu label kendaraan.

## Pembagian data

Gunakan manifest v2 berisi 3.999 foto untuk kedua model. Rasio internal mendekati 80/10/10. Jumlah foto per kelas di bawah berasal dari manifest yang sudah ada. Arsip memiliki 3.999 hash berkas unik dan tidak mencatat grup kamera atau sesi. [Riwayat penyusunan arsip](../README.md#hasil-pada-arsip-drive)

| Peran | Asal | Bus | Mobil | Motor | Total |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Latih | Arsip v2 | 800 | 1.199 | 1.200 | 3.199 |
| Validasi untuk pemilihan checkpoint | Arsip v2 | 100 | 150 | 150 | 400 |
| Uji internal | Arsip v2 | 100 | 150 | 150 | 400 |
| Uji eksternal | MIO-TCD Classification | 300 | 450 | 450 | 1.200 |

1. Ambil label eksternal dari **gt_train.csv** di arsip resmi MIO-TCD Classification. Nama split tersebut mengikuti challenge MIO-TCD. Di eksperimen ini, seluruh gambar terpilih berperan sebagai data uji eksternal. Dokumentasi di dalam arsip menjelaskan bahwa your_results_test.csv berisi isian acak. Pada 9 Desember 2026, saya memeriksa berkas label resmi dan menghitung 10.316 bus, 260.518 car, dan 1.982 motorcycle sebelum penyaringan citra. [Rilis MIO-TCD](https://tcd.miovision.com/challenge/dataset.html) · [Arsip resmi beserta README dan label](https://tcd.miovision.com/static/dataset/MIO-TCD-Classification.tar)
2. Petakan bus ke bus, car ke car, dan motorcycle ke motorbike. Gunakan tiga kelas itu untuk menetapkan cakupan evaluasi. Pertahankan gambar buram atau kecil yang masih bisa dibaca. Terapkan kuota **300/450/450** untuk menyamakan proporsi label dengan uji internal, karena precision dan macro-F1 dapat berubah saat proporsi kelas berubah.
3. Urutkan ID citra tiap kelas, acak dengan seed sampling 42, lalu ambil citra pertama yang lolos pemeriksaan sampai kuota terpenuhi. Periksa file rusak serta SHA-256 yang berulang dalam sampel eksternal atau muncul di salah satu split arsip. Simpan ID, label asli, label proyek, SHA-256, seed, dan alasan pengecualian dalam manifest evaluasi. Bekukan manifest sebelum melihat prediksi. Kedua model dan ketiga seed pelatihan memakai gambar uji yang sama.
4. Gunakan hanya train arsip untuk pembaruan bobot dan validasi arsip untuk pemilihan checkpoint. Jalankan uji internal dan MIO-TCD setelah checkpoint terkunci. Laporkan hasil sebagai uji lintas dataset pada sampel tiga kelas dengan proporsi yang ditetapkan. Komposisi tersebut mengikuti arsip proyek.

## Konfigurasi pelatihan

| Pengaturan | CNN lama | MobileNetV3 Small |
| --- | --- | --- |
| Arsitektur | Tiga blok konvolusi dari notebook lama, 897.027 parameter | TorchVision MobileNetV3 Small dengan keluaran tiga kelas |
| Inisialisasi | Bobot acak | IMAGENET1K_V1 dengan layer keluaran baru, lalu fine-tuning seluruh jaringan |
| Optimizer dan learning rate | Adam, 0,001 | Adam, 0,0003 |
| Batch, batas epoch, dan patience | 32, 30 epoch, 10 epoch | 32, 30 epoch, 10 epoch |
| Loss | Cross-entropy dengan label smoothing 0,1 | Cross-entropy dengan label smoothing 0,1 |
| Pengulangan | Seed 42, 43, 44 | Seed 42, 43, 44 |

- Konversi kedua input ke RGB, ubah ukuran penuh ke 224 × 224 dengan interpolasi sama, lalu normalisasi dengan statistik ImageNet. Pakai rotasi acak ±15°, flip horizontal dengan probabilitas 0,5, dan perubahan brightness/contrast hingga 0,2 hanya saat latih. Gunakan distribusi kelas arsip dalam keenam pelatihan. Pilih epoch dengan macro-F1 validasi tertinggi dan pertahankan epoch pertama jika skornya seri.
- Gunakan arsitektur CNN lama dari vehicle_model.py dan jalur eksperimen arsip. CLI saat ini memakai resize langsung untuk CNN dan transform bawaan berbobot ImageNet untuk MobileNet. Saat implementasi, aktifkan transform bersama di loader eksperimen untuk train, validasi, dan kedua set uji. Perbandingan ini mencakup efek arsitektur serta bobot awal dan learning rate yang ditetapkan untuk masing-masing model. [Arsitektur dan transform saat ini](../vehicle_model.py) · [Pelatihan dan evaluasi](../research/classification.py)
- Simpan checkpoint tiap seed di direktori terpisah bersama versi dependensi, konfigurasi, hash manifest, dan skor validasi per epoch. Jalur compare menerima direktori eksternal berisi folder bus, car, dan motorbike serta mencatat prediksi dan sampel salah. [CLI eksperimen](../experiment.py)

## Metrik dan cara membaca hasil

| Metrik | Penggunaan |
| --- | --- |
| Macro-F1 internal dan eksternal | Hitung rata-rata F1 bus, mobil, dan motor dengan bobot sama. Laporkan mean dan simpangan baku dari tiga seed. |
| Keunggulan eksternal | Hitung macro-F1 MobileNet dikurangi macro-F1 CNN pada MIO-TCD untuk tiap seed. Nilai positif berpihak pada MobileNet. |
| Penurunan lintas dataset | Untuk tiap model, hitung macro-F1 uji internal dikurangi macro-F1 MIO-TCD dari checkpoint yang sama. Nilai positif menunjukkan penurunan. Laporkan dalam poin persentase. |
| Precision, recall, F1, dan jumlah sampel per kelas | Lihat kelas mana yang kehilangan performa. Tampilkan confusion matrix dengan jumlah dan persentase per baris. |
| Akurasi | Laporkan sebagai angka pelengkap pada kedua set uji. |

Hitung selisih antarmodel secara berpasangan per seed. Jika melaporkan interval 95% dari bootstrap gambar, ambil ulang ID secara berpasangan dan terstratifikasi menurut kelas. Untuk selisih lintas dataset, resampling kedua set dilakukan secara terpisah. Gunakan simpangan baku antarseed untuk variasi pelatihan. Interval berbasis gambar berlaku pada sampel yang diuji dan mengasumsikan independensi antargambar. Metadata kamera atau lintasan diperlukan untuk menghitung ketidakpastian antarkamera.

Satu tabel utama memuat hasil internal, eksternal, dan penurunan untuk masing-masing model. Tambahkan recall per kelas dan contoh kesalahan dari ID yang sama. Catat hasil berdasarkan standar tiga kelas yang telah ditetapkan. Pertanyaan mengenai lokasi CCTV Indonesia memerlukan pengujian tambahan pada data lokal. [Catatan literatur dan celah riset](GAP_RISET_KLASIFIKASI_KENDARAAN.md)
