# Lajur OOP dari awal

Notebook utama: [Lajur_Riset_Lengkap_Colab.ipynb](../Lajur_Riset_Lengkap_Colab.ipynb), di [Colab proyek](https://colab.research.google.com/drive/1y2HmnfaO_PIJMOzWMd7R3dJACA4fI9U4?usp=sharing).

Implementasi baru berada di `lajur_oop/`. Notebook menampilkan isi class yang sama secara langsung, sehingga bisa dijalankan tanpa mengunduh kode atau checkpoint proyek lama. File Python menjadi sumber untuk pengujian dan pembuatan ulang notebook.

## Mulai di Colab

1. Pilih runtime GPU bila tersedia, lalu jalankan notebook dari atas.
2. Jika dataset sudah ada, isi `DATASET_FOLDER` dengan folder berisi `bus`, `car`, dan `motorbike`. Jika kosong, notebook mengunduh arsip dataset Drive melalui login Google resmi.
3. Isi `GROUPS_CSV` jika beberapa foto berasal dari kendaraan, video, atau sesi yang sama. CSV berisi kolom `path,group`. Tanpa metadata grup, independensi sumber belum dijamin.
4. Bawaan `LATIH_ULANG=True` melakukan training baru. CNN dilatih dari awal; MobileNet menggunakan bobot awal ImageNet dan dilatih ulang untuk tiga kelas.
5. Isi `FOTO_UJI` untuk menguji foto sendiri dengan detektor kendaraan.
6. Aktifkan `JALANKAN_LIME`, `EKSPOR_ONNX`, atau `BUKA_TENSORBOARD` bila diperlukan. Buka ONNX melalui [Netron](https://netron.app/).
7. Isi `DATASET_BALI` dan aktifkan `LATIH_ATRIBUT` bila anotasi tersedia. `BANDINGKAN_SINGLE_TASK` membandingkan satu head dengan multi-task.
8. Isi `DATASET_EKSTERNAL` untuk klasifikasi eksternal atau `BALI_EKSTERNAL` untuk evaluasi atribut.
9. Aktifkan `UNDUH_HASIL` untuk menyimpan model dan hasil sebelum runtime berakhir.

## Tanggung jawab class

| File | Objek utama | Tanggung jawab |
|---|---|---|
| `data.py` | `ExperimentConfig`, `DriveDataset`, `DatasetManager`, `VehicleDataset` | Seed, unduhan aman, validasi/split terkunci, tensor gambar |
| `models.py` | `VehicleCNN`, `VehicleClassifier` | Arsitektur, prediksi, checkpoint, ONNX |
| `training.py` | `ClassifierTrainer` | Training/validation, early stopping, TensorBoard |
| `evaluation.py` | `ClassifierEvaluator` | Test, kalibrasi dari validation, CI, ROC/PR, confusion matrix, LIME |
| `vision.py` | `VehicleDetector` | Deteksi empat jenis kendaraan |
| `annotations.py` | `AnnotationData`, `AttributeTrainer` | Validasi anotasi dan pelatihan atribut tunggal atau multi-task |

Alur utama: `DatasetManager → ClassifierTrainer.fit() → checkpoint → ClassifierEvaluator.evaluate()`.
Alur foto memakai `VehicleDetector` untuk mendeteksi kendaraan dan `VehicleClassifier` untuk klasifikasi crop.

`Dataset` dan `nn.Module` menggunakan inheritance PyTorch. Detector dan pengklasifikasi memiliki pemanggilan tersendiri sehingga bisa diuji secara terpisah.

## Menjalankan dan memeriksa secara lokal

```powershell
python -m pip install -r requirements-research.txt
python scripts/build_oop_notebook.py
python -m pytest tests/test_oop_workflow.py -q
python scripts/validate_oop_notebook.py --extras
```

Validasi notebook memakai 30 foto nyata per kelas dan satu epoch baru di CPU. Hasil eksekusi, notebook terisi, dan provenance disimpan terpisah di `artifacts/oop_validation/`; notebook utama tetap bersih agar tidak memuat angka lama. Validasi kecil ini memeriksa program, bukan mengukur performa akhir.

`build_colab_notebook.py`, `prepare_colab_cloud.py`, dan `execute_colab_notebook.py` tetap menjadi entry point kompatibel untuk implementasi baru. Setelah mengubah file Python, bangun ulang notebook agar kode Colab sama dengan yang diuji.

Checkpoint baru memakai format `lajur_oop_*`; CNN baru memiliki arsitektur berbeda dan memerlukan training baru. Hasil riset baru tidak otomatis mengganti model pada aplikasi web. Notebook `Lajur_Riset_Lengkap_Colab_Mandiri.ipynb` dan `DL_Klasifikasi_kendaraan_v2.ipynb` merupakan arsip versi sebelumnya.

Model atribut Bali membutuhkan dataset beranotasi. Evaluasi lapangan memerlukan sampel eksternal.
