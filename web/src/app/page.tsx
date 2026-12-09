import type { Metadata } from "next";
import { PageHeading } from "@/components/page-heading";
import { AnalysisWorkspace } from "@/components/analysis-workspace";
import { photoContributionsConfigured } from "@/lib/database";
export const metadata: Metadata = {
  title: "Analisis Foto Kendaraan",
  alternates: { canonical: "/", types: { "text/markdown": "/index.md" } },
};
export default function PhotoPage() {
  return (
    <>
      <PageHeading
        title="Analisis foto kendaraan"
        description="Temukan beberapa kendaraan dalam satu foto atau kenali jenis satu kendaraan."
      />
      <AnalysisWorkspace photoContributionsEnabled={photoContributionsConfigured()} />
    </>
  );
}
