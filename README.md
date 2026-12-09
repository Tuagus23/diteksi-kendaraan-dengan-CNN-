# Klasifikasi kendaraan v2

## Notebook OOP dari awal

`Lajur_Riset_Lengkap_Colab.ipynb` menampilkan class dari `lajur_oop/` secara langsung. Jalankan klasifikasi, deteksi kendaraan, evaluasi, dan eksperimen atribut opsional. Buka [Colab proyek](https://colab.research.google.com/drive/1y2HmnfaO_PIJMOzWMd7R3dJACA4fI9U4?usp=sharing) dan ikuti [panduan OOP](docs/OOP_DARI_AWAL.md).

Bawaan notebook melakukan training baru; checkpoint lama tidak cocok dengan CNN baru. Bangun notebook dengan `python scripts/build_oop_notebook.py`, uji class dengan `python -m pytest tests/test_oop_workflow.py -q`, dan jalankan validasi lokal 90 foto/satu epoch dengan `python scripts/validate_oop_notebook.py --extras`.

## Ruang riset kendaraan

Deteksi foto mendukung bus, mobil, motor, dan truk. Klasifikasi foto satu kendaraan memakai tiga kelas. Notebook juga mendukung eksperimen atribut merek, model, dan warna.

Frontend menggunakan Next.js App Router dan TypeScript, dengan komponen Animate UI serta ONNX Runtime Web. Jalankan `python -m pip install -r requirements-research.txt` dan `python -m uvicorn api:app --host 127.0.0.1 --port 8000` dari root proyek. Di terminal kedua, masuk ke `web`, jalankan `npm ci` lalu `npm run dev`. Buka [aplikasi lokal](http://127.0.0.1:5173). Lihat [panduan riset](RESEARCH.md) untuk anotasi, pelatihan, evaluasi, sumber baseline, serta batas implementasi.

Pencocokan manual memakai data contoh di Neon. Pada mode foto satu kendaraan, pengguna dapat memberi izin untuk menyimpan foto dan koreksi kelas ke antrean tinjauan. Foto disimpan di Vercel Blob privat. Lihat [koneksi Neon](docs/NEON_DATABASE.md).

Demo mendeteksi bus, mobil, motor, dan truk dalam foto. Eksperimennya membandingkan CNN dari notebook lama dengan MobileNetV3 Small berbobot awal ImageNet untuk klasifikasi satu kendaraan dalam tiga kelas arsip.

Confusion matrix di notebook lama mencatat 378 prediksi benar dari 400 gambar (94,5%). Sel pembagian data mencatat 399 gambar test. Pakai hasil dari `compare` untuk menilai kedua model pada pembagian data v2.

## Demo web

Demo di folder `web/` menjalankan detektor dan model klasifikasi melalui ONNX Runtime Web. Unggah foto atau jalankan contoh yang tersedia. Pemrosesan piksel berjalan di browser, sementara model diunduh saat pertama kali diperlukan. [Deployment Lajur](https://vercel.com/nigggas/lajur-deteksi-kendaraan/deployments)

```sh
cd web
npm ci
npm run dev
```

Gunakan Node.js 24.x, sesuai runtime Vercel pada `package.json`. Jalankan `npm run typecheck` atau `npm run build` dari `web`.

Di Vercel, pilih root `web`, preset Next.js, dan build `npm run build`. Aktifkan akses sumber di luar root untuk panduan eksperimen. Hubungkan Neon untuk pencocokan dan Blob privat untuk kontribusi foto. Deteksi serta klasifikasi memakai model ONNX di browser.

Halaman publik menyediakan canonical, metadata, JSON-LD `WebSite`/`SoftwareApplication`, `/robots.txt`, `/sitemap.xml`, `/llms.txt`, dan versi Markdown `/index.md`. Ringkasan migrasi, motion, dan verifikasi ada di [catatan rework](docs/UI_REWORK.md).

- Detektor browser memakai SSDLite320 MobileNetV3 Large dengan bobot konvolusi COCO V1 yang dikuantisasi ke INT8. Dari root proyek, jalankan `python scripts/compact_detector.py --output web/public/models/detector-int8.onnx` untuk membuatnya dari ekspor FP32. [Model TorchVision](https://docs.pytorch.org/vision/stable/models/generated/torchvision.models.detection.ssdlite320_mobilenet_v3_large.html) · [Ketentuan COCO](https://cocodataset.org/dataset/termsofuse.htm)
- Mode foto satu kendaraan memakai CNN kustom tiga kelas dari checkpoint demo Streamlit lama. Model ONNX dilayani di browser. Ekspor ulang dari root dengan `python export_models.py --checkpoint data/legacy/model_best.pth --classifier-only`. Mode deteksi beberapa kendaraan memakai detektor SSDLite.
- Foto contoh oleh Nugroho Adie, dikecilkan dan dikonversi ke WebP. [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Traffic_in_the_street_of_Casablanca,_Jakarta;_November_2011.jpg) Â· [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)

## Demo Streamlit

Gunakan Python 3.11 atau lebih baru. Jalankan dari folder ini.

```powershell
python -m pip install -r requirements.txt
python -m streamlit run app.py
```

- **Deteksi kendaraan** membuka mode bawaan. Unggah foto jalan untuk melihat kotak, kelas, dan skor tiap kendaraan. Detektor SSDLite memakai bobot COCO dan menampilkan deteksi bus, mobil, motor, atau truk dengan skor minimal 50%. Bobot diunduh saat pertama kali dipakai. [Dokumentasi TorchVision](https://docs.pytorch.org/vision/stable/models/generated/torchvision.models.detection.ssdlite320_mobilenet_v3_large.html)
- **Klasifikasi satu kendaraan** memakai checkpoint di `artifacts/` atau `data/legacy/model_best.pth` jika tersedia. Unggah foto atau potongan yang berfokus pada satu kendaraan. Skor yang tampil berasal dari softmax tiga kelas.

Untuk memakai checkpoint dari lokasi lain, atur `$env:VEHICLE_CHECKPOINT` ke path file sebelum membuka demo. Pengaturan ini membuka mode klasifikasi secara bawaan. Gunakan checkpoint yang sumbernya kamu kenal.

## Jalankan eksperimen

Dataset berada di subfolder `Data Awal` dengan kelas `bus`, `car`, dan `motorbike`. Untuk menjalankan dari salinan lokal, tempatkan folder tersebut di `data/Data Awal` atau gunakan `--data` dengan path lain.

Di Colab, buka `DL_Klasifikasi_kendaraan_v2.ipynb`. Sambungkan Drive dan atur lokasi proyek di sel konfigurasi. Dataset bisa dibaca dari `/content/drive/MyDrive/Data DL/Data Awal` jika folder `Data DL` ada di My Drive.

```powershell
$dataset = "data/Data Awal"
python experiment.py prepare --data $dataset
python experiment.py train --data $dataset --model cnn
python experiment.py train --data $dataset --model mobilenet_v3_small
python experiment.py compare --data $dataset
```

`prepare` mencatat setiap gambar dan SHA-256 dalam `artifacts/manifest.csv`. Pembagian per kelas menargetkan 80/10/10. File korup dan gambar berisi byte identik dilaporkan saat pemindaian. Folder dataset bisa berisi foto buram yang tetap valid. Manifest yang sudah dibuat dilindungi dari perubahan saat `prepare` dijalankan ulang.

Jika foto dari satu video atau sesi pemotretan tersebar di beberapa file, buat CSV dengan kolom `path,group`, misalnya `motorbike/frame_001.jpg,video_01`. Tambahkan `--groups groups.csv` saat membuat manifest supaya satu grup utuh masuk ke split yang sama. Nama grup bisa dipakai lintas kelas. Pemeriksaan SHA-256 menemukan file yang byte-nya identik. Untuk foto dari video atau duplikat yang sudah diubah ukurannya, isi kolom grup berdasarkan sumber.

Kedua model memakai augmentasi saat pelatihan dan memilih checkpoint berdasarkan macro-F1 validasi. MobileNet mengunduh bobot ImageNet pada pelatihan pertama. Kamu bisa mencoba `--class-weighted` untuk menguji dampak penyeimbangan kelas. Jalankan percobaan alternatif dengan `--output` ke folder tersendiri. Jumlah epoch dan seed bisa diatur lewat CLI. Latih dengan GPU bila tersedia.

`compare` menghasilkan `artifacts/evaluation/comparison.json` dan CSV prediksi salah untuk tiap model. Laporan berisi accuracy, macro-F1, precision, recall, F1, dan confusion matrix. Pengukuran latensi CPU mencakup forward pass satu gambar yang sudah diproses. Tambahkan `--external-data "data/Test Baru"` untuk menguji foto dari sumber baru yang memakai struktur tiga kelas yang sama. Program akan menolak set eksternal yang punya file identik dengan dataset utama.

### Pakai arsip yang sudah diunduh

Jika memiliki `dataset_balanced.zip`, ekstrak arsip tersebut ke `data/dataset_balanced`. Arsip ini memiliki 4.500 gambar, termasuk 500 file turunan bus bernama `aug_<nomor>_*`. Gunakan `--exclude-generated` saat membuat manifest arsip supaya file turunan ini tersaring sebelum pembagian data.

```powershell
$dataset = "data/dataset_balanced"
$hasil = "artifacts/balanced_archive"
$manifest = Join-Path $hasil "manifest.csv"
python experiment.py prepare --data $dataset --manifest $manifest --exclude-generated
python experiment.py train --data $dataset --manifest $manifest --output $hasil --model cnn
python experiment.py train --data $dataset --manifest $manifest --output $hasil --model mobilenet_v3_small
python experiment.py compare --data $dataset --manifest $manifest --checkpoints $hasil --output "$hasil/evaluation"
```

## Hasil pada arsip Drive

Setelah 500 foto turunan bus dan satu duplikat mobil dikeluarkan, manifest berisi 3.999 foto. Pembagiannya 3.199 train, 400 validation, dan 400 test. Masing-masing model dilatih satu epoch di CPU dengan seed 42. CNN dilatih dari awal, sementara MobileNet menggunakan bobot awal ImageNet.

| Model | Prediksi benar | Akurasi test | Macro-F1 test | Median forward CPU |
| --- | ---: | ---: | ---: | ---: |
| CNN | 313 dari 400 | 78,25% | 0,776 | 20,15 ms |
| MobileNetV3 Small pretrained | 397 dari 400 | 99,25% | 0,992 | 12,58 ms |

Hasil klasifikasi ini berlaku untuk split arsip yang tercatat di `artifacts/balanced_archive/manifest.csv`. Jalankan perintah evaluasi di atas untuk menghasilkan recall tiap kelas, confusion matrix, dan daftar foto yang salah di `artifacts/balanced_archive/evaluation/`.

## Uji coba dengan foto dari Drive

Pengujian awal memakai 90 foto dari `Data Awal` dengan 30 foto per kelas. Kedua model dilatih selama lima epoch pada split 72 train, 9 validation, dan 9 test. Checkpoint terbaik masing-masing terpilih pada epoch kedua.

| Model | Prediksi benar | Macro-F1 test |
| --- | ---: | ---: |
| CNN | 3 dari 9 | 0,267 |
| MobileNetV3 Small pretrained | 8 dari 9 | 0,886 |

Jumlah gambar test ini cukup untuk memeriksa bahwa alur klasifikasi berjalan. Ukur performa dengan pembagian data yang lebih besar sebelum membandingkannya dengan hasil notebook lama. Hasil uji coba tersimpan di `artifacts/drive_subset/evaluation/comparison.json`. Kedua model uji coba bisa dipilih di demo saat checkpoint-nya tersedia.


### Notebook OOP dan visualisasi

Notebook `Lajur_Riset_Lengkap_Colab.ipynb` menggunakan implementasi mandiri `lajur_oop/` yang dijelaskan dalam [panduan OOP](docs/OOP_DARI_AWAL.md). Laporan mencakup ROC/PR, confusion matrix ternormalisasi, calibration/ECE/Brier/NLL, CI 95%, paired bootstrap, CSV probabilitas, LIME, TensorBoard dan ekspor ONNX untuk Netron. CLI arsip `experiment.py` tetap memakai `research/`. Instal dependensi melalui `python -m pip install -r requirements-research.txt`. Detail protokol dan keterbatasan ada di `RESEARCH.md`.
