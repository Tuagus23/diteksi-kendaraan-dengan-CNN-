import type { Metadata } from "next";
import Link from "next/link";
import {
  Download,
  FileText,
  ImageIcon,
  ScanLine,
  FlaskConical,
  Info,
} from "lucide-react";
import { PageHeading } from "@/components/page-heading";
export const metadata: Metadata = {
  title: "Panduan Penggunaan Lajur",
  description:
    "Panduan deteksi dan klasifikasi foto kendaraan serta persiapan eksperimen Lajur.",
  alternates: {
    canonical: "/panduan",
    types: { "text/markdown": "/RESEARCH.md" },
  },
};
export default function GuidePage() {
  return (
    <>
      <PageHeading
        title="Panduan penggunaan"
        description="Mulai dari foto, pilih pemeriksaan, lalu lihat hasil dan langkah untuk eksperimen."
        extra={
          <a className="button secondary" href="/RESEARCH.md" download>
            <Download aria-hidden="true" />
            Panduan riset lengkap
          </a>
        }
      />
      <article className="guide-article">
        <section>
          <h2>
            <ImageIcon aria-hidden="true" />
            Mulai dari foto
          </h2>
          <ol className="guide-start-steps">
            <li>
              <strong>Pilih foto.</strong> Gunakan JPG, PNG, atau WebP maksimal
              10 MB dan 32 megapiksel, atau coba foto contoh.
            </li>
            <li>
              <strong>Pilih pemeriksaan.</strong> Cari beberapa kendaraan atau
              kenali jenis satu kendaraan.
            </li>
            <li>
              <strong>Jalankan pemeriksaan.</strong> Tekan tombol biru, lalu
              lihat hasil di samping atau di bawah foto.
            </li>
          </ol>
          <dl className="guide-definitions">
            <div>
              <dt>Cari kendaraan</dt>
              <dd>
                Menandai bus, mobil, motor, dan truk dalam satu foto. Pilih
                salah satu hasil untuk melihat tandanya di foto. Batas skor
                minimum bisa diatur dari 10% sampai 90%, dengan bawaan 50%.
                Setelah analisis, mengganti batas langsung memperbarui kotak dan
                daftar hasil. Batas rendah dapat menampilkan prediksi salah atau
                kotak berulang.
              </dd>
            </div>
            <div>
              <dt>Foto satu kendaraan</dt>
              <dd>
                Menghasilkan prediksi bus, mobil, atau motor untuk foto yang
                berfokus pada satu kendaraan.
              </dd>
            </div>
          </dl>
          <Link className="guide-link" href="/">
            Buka analisis foto
          </Link>
        </section>
        <section>
          <h2>
            <ScanLine aria-hidden="true" />
            Cocokkan data contoh secara manual
          </h2>
          <p>
            Ketik nomor pelat atau pilih salah satu contoh, centang konfirmasi,
            lalu tekan <strong>Cocokkan data contoh</strong>.
          </p>
          <p>
            Pencocokan memakai tiga <strong>data contoh buatan</strong>. Status
            PKB, pengesahan tahunan, dan masa berlaku STNK berasal dari data
            buatan. Lajur tidak terhubung ke Samsat atau layanan pemerintah dan
            tidak menampilkan identitas pemilik.
          </p>
        </section>
        <details className="guide-technical">
          <summary>Untuk peneliti dan pengembang</summary>
          <section>
            <h2>
              <FlaskConical aria-hidden="true" />
              Siapkan aplikasi dan eksperimen
            </h2>
            <p>
              Deteksi dan klasifikasi berjalan di browser. Pencocokan sintetis dan
              kontribusi foto tersambung ke Neon melalui Next.js.
            </p>
            <h3>Antarmuka · direktori web</h3>
            <pre>
              <code>npm ci{"\n"}npm run dev</code>
            </pre>
            <p>Antarmuka tersedia di <code>http://127.0.0.1:5173</code>.</p>
            <Link className="guide-link" href="/eksperimen">
              Siapkan perintah eksperimen
            </Link>
          </section>
          <section>
            <h2>
              <Info aria-hidden="true" />
              Batas yang perlu diperhatikan
            </h2>
            <p>
              Detektor menggunakan baseline publik COCO. Model merek, model kendaraan,
              dan warna membutuhkan label serta checkpoint sendiri.
            </p>
            <p>
              Angka 99,25% pada arsip proyek merupakan hasil klasifikasi 400
              foto arsip dengan split tertentu. Angka itu berlaku pada split tersebut. Dataset Bali beranotasi dan
              uji eksternal tetap diperlukan.
            </p>
            <a className="guide-link" href="/RESEARCH.md">
              <FileText aria-hidden="true" />
              Baca protokol dan batas implementasi lengkap
            </a>
          </section>
        </details>
      </article>
    </>
  );
}
