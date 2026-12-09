"use client";

import { useRef, useState, type CSSProperties } from "react";
import { Download, ImageIcon, ScanLine, Upload } from "lucide-react";
import { Button } from "@animate-ui/react/primitives/buttons/button";
import {
  Highlight,
  HighlightItem,
} from "@animate-ui/react/primitives/effects/highlight";
import {
  Tabs,
  TabsContent,
  TabsContents,
  TabsHighlight,
  TabsHighlightItem,
  TabsList,
  TabsTrigger,
} from "@animate-ui/react/primitives/tabs";
import { useAnalysis } from "@/hooks/use-analysis";
import {
  VEHICLE_LABELS,
  isClassificationClass,
  percentage,
  type Engine,
} from "@/lib/types";
import { IdentityPanel } from "./identity-panel";
import { PhotoContribution } from "./photo-contribution";

const methods = [
  { value: "detection", name: "Cari kendaraan", detail: "Tandai bus, mobil, motor, dan truk dalam foto." },
  { value: "classification", name: "Foto satu kendaraan", detail: "Kenali bus, mobil, atau motor dalam foto." },
] as const;
const thresholds = [10, 20, 30, 40, 50, 60, 70, 80, 90];

export function AnalysisWorkspace({
  photoContributionsEnabled,
}: {
  photoContributionsEnabled: boolean;
}) {
  const a = useAnalysis();
  const input = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const classification = a.engine === "classification";
  const prediction = classification ? a.objects[0] : undefined;
  const result = a.photoResult;
  const width = result?.width ?? a.source?.width ?? 1;
  const height = result?.height ?? a.source?.height ?? 1;
  const controlsBusy = a.busy || a.preparing;

  return (
    <>
      <div className="analysis-grid">
        <section className="photo-column" aria-label="Foto untuk analisis">
          <input
            ref={input}
            type="file"
            accept=".jpg,.jpeg,.png,.webp"
            hidden
            onChange={(event) => {
              void a.acceptFile(event.target.files?.[0]);
              event.target.value = "";
            }}
          />
          <div
            className="photo-input"
            data-dragging={dragging}
            data-loaded={Boolean(a.source)}
            onDragOver={(event) => {
              event.preventDefault();
              if (!controlsBusy) setDragging(true);
            }}
            onDragLeave={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget as Node))
                setDragging(false);
            }}
            onDrop={(event) => {
              event.preventDefault();
              setDragging(false);
              if (!controlsBusy) void a.acceptFile(event.dataTransfer.files[0]);
            }}
          >
            {a.source ? (
              <figure className="media-viewer">
                <div className="viewer-header">
                  <div>
                    <strong>{a.source.name}</strong>
                    <span>{width} × {height} piksel</span>
                  </div>
                  <Button
                    className="button quiet"
                    onClick={() => input.current?.click()}
                    disabled={controlsBusy}
                  >
                    Ganti foto
                  </Button>
                </div>
                <div className="media-stage" aria-busy={a.busy}>
                  <div
                    className="media-frame"
                    style={{ "--photo-ratio": width / height } as CSSProperties}
                  >
                    <img
                      src={a.source.url}
                      width={a.source.width}
                      height={a.source.height}
                      alt={a.source.example ? "Lalu lintas di Jalan Casablanca, Jakarta" : "Foto untuk analisis kendaraan"}
                    />
                    {!classification && (
                      <div className="vehicle-overlays" aria-hidden="true">
                        {a.objects.map(({ box, label }, index) =>
                          box && (
                            <div
                              className={index === a.selected ? "vehicle-box selected" : "vehicle-box"}
                              key={index + "-" + label}
                              style={{
                                left: (box[0] / width) * 100 + "%",
                                top: (box[1] / height) * 100 + "%",
                                width: ((box[2] - box[0]) / width) * 100 + "%",
                                height: ((box[3] - box[1]) / height) * 100 + "%",
                              }}
                            >
                              <span className={box[0] / width > 0.75 ? "align-end" : ""}>
                                {index + 1} {VEHICLE_LABELS[label]}
                              </span>
                            </div>
                          ),
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </figure>
            ) : (
              <div className="upload-placeholder">
                <span className="upload-symbol"><ImageIcon aria-hidden="true" /></span>
                <h2>Unggah foto</h2>
                <p>{dragging ? "Lepaskan foto di sini." : "Pilih foto atau tarik ke sini."}</p>
                <Button
                  className="button primary"
                  onClick={() => input.current?.click()}
                  disabled={controlsBusy}
                >
                  <Upload aria-hidden="true" />
                  {a.preparing ? "Menyiapkan…" : "Pilih foto"}
                </Button>
                <span className="field-help">JPG, PNG, atau WebP · Maks. 10 MB</span>
              </div>
            )}
          </div>
          <div className="photo-tools">
            <Button className="text-button" onClick={a.loadExample} disabled={controlsBusy}>
              Coba foto contoh
            </Button>
            {a.source?.example && (
              <span className="field-help photo-credit">
                <a href="https://commons.wikimedia.org/wiki/File:Traffic_in_the_street_of_Casablanca,_Jakarta;_November_2011.jpg">
                  Nugroho Adie
                </a>
                {" · "}
                <a href="https://creativecommons.org/licenses/by/2.0/">CC BY 2.0</a>
              </span>
            )}
          </div>
        </section>

        <div className="analysis-inspector">
          <section aria-labelledby="method-title">
            <h2 id="method-title">Metode analisis</h2>
            <Tabs
              value={a.engine}
              onValueChange={(value) => a.changeEngine(value as Engine)}
              className="method-tabs"
            >
              <TabsHighlight mode="parent" className="method-highlight">
                <TabsList className="method-list" aria-labelledby="method-title">
                  {methods.map(({ value, name }) => (
                    <TabsHighlightItem key={value} value={value} asChild>
                      <TabsTrigger className="method-trigger" value={value} disabled={controlsBusy}>
                        {name}
                      </TabsTrigger>
                    </TabsHighlightItem>
                  ))}
                </TabsList>
              </TabsHighlight>
              <TabsContents className="method-contents">
                {methods.map(({ value, detail }) => (
                  <TabsContent key={value} value={value} className="method-content">
                    <p>{detail}</p>
                  </TabsContent>
                ))}
              </TabsContents>
            </Tabs>
            <Button
              className="button primary run-button"
              onClick={() => void a.run()}
              disabled={controlsBusy || !a.source}
            >
              <ScanLine aria-hidden="true" />
              {a.busy ? "Menganalisis…" : classification ? "Kenali kendaraan" : "Cari kendaraan"}
            </Button>
            <p className="analysis-privacy field-help">
              {classification && photoContributionsEnabled
                ? "Analisis di perangkatmu. Foto dikirim jika kamu memilih menyumbangkannya."
                : "Analisis berjalan di perangkatmu."}
            </p>
            <details className="model-details">
              <summary>{classification ? "Detail model" : "Detail dan pengaturan"}</summary>
              <p className="model-caption">
                {classification ? "CNN kustom · bobot demo lama" : "SSDLite · bobot COCO"}
              </p>
              {!classification && (
                <div className="detection-options">
                  <label htmlFor="detection-threshold">Batas skor minimum</label>
                  <select
                    id="detection-threshold"
                    value={a.detectionThreshold}
                    disabled={controlsBusy}
                    aria-describedby="detection-threshold-help"
                    onChange={(event) => a.changeDetectionThreshold(Number(event.target.value))}
                  >
                    {thresholds.map((score) => (
                      <option key={score} value={score / 100}>
                        {score}%{score === 50 ? " (bawaan)" : ""}
                      </option>
                    ))}
                  </select>
                  <p className="field-help" id="detection-threshold-help">
                    Batas yang lebih rendah menampilkan lebih banyak kandidat.
                  </p>
                </div>
              )}
            </details>
            <p
              className={a.phase === "idle" ? "analysis-status sr-only" : "analysis-status"}
              role="status"
              data-state={a.phase}
            >
              {a.message}
            </p>
            {a.busy && (
              <div className="analysis-progress-row">
                <progress aria-label="Kemajuan analisis" />
                <Button className="text-button" onClick={() => a.cancel()}>
                  Batalkan
                </Button>
              </div>
            )}
          </section>

          {result && (
            <section className="findings-panel" aria-labelledby="findings-title">
              <h2 id="findings-title">Hasil analisis</h2>
              {classification && (
                <ul className="findings-list classification-list" aria-label="Skor setiap kelas">
                  {a.objects.map((object, index) => (
                    <li className="finding-row" key={object.label} data-prediction={index === 0}>
                      <span>{VEHICLE_LABELS[object.label]}</span>
                      <span className="finding-score">{percentage(object.score)}</span>
                    </li>
                  ))}
                </ul>
              )}
              {!classification && (a.objects.length ? (
                <Highlight
                  mode="parent"
                  as="ol"
                  controlledItems
                  value={String(a.selected)}
                  hover
                  click
                  className="finding-highlight"
                  containerClassName="findings-list"
                  aria-label="Kendaraan yang terdeteksi"
                >
                  {a.objects.map((object, index) => (
                    <HighlightItem key={index + "-" + object.label} value={String(index)} asChild>
                      <li>
                        <Button
                          className="finding-row"
                          aria-pressed={index === a.selected}
                          onClick={() => a.setSelected(index)}
                        >
                          <span className="finding-index">{index + 1}</span>
                          <span>{VEHICLE_LABELS[object.label]}</span>
                          <span className="finding-score">{percentage(object.score)}</span>
                        </Button>
                      </li>
                    </HighlightItem>
                  ))}
                </Highlight>
              ) : (
                <p className="field-help">Turunkan batas skor di pengaturan atau pilih foto yang lebih jelas.</p>
              ))}
              {photoContributionsEnabled && a.source?.file && prediction &&
                isClassificationClass(prediction.label) && prediction.score !== null && (
                  <PhotoContribution
                    key={a.source.url}
                    file={a.source.file}
                    prediction={prediction.label}
                    score={prediction.score}
                  />
                )}
              <Button className="text-button export-button" onClick={a.exportResults}>
                <Download aria-hidden="true" />
                Unduh hasil JSON
              </Button>
            </section>
          )}
        </div>
      </div>
      <IdentityPanel vehicle={classification ? undefined : a.selectedVehicle} />
    </>
  );
}
