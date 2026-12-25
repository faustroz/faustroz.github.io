"use client";

import { useState } from "react";
import { Download, X } from "lucide-react";
import { requireSupabase } from "@/lib/supabase/client";
import { downloadBlob } from "@/lib/hub/anki-browser.mjs";
import { generateQuestionCsv } from "@/lib/hub/question-bank.mjs";
import { buildQuestionZip, EXPORT_FIELDS, exportOptions, selectForExport } from "@/lib/hub/question-export.mjs";

const FORMAT_LABELS = { mcq: "MCQ", essay: "Essay" };

async function loadImage(path) {
  const { data, error } = await requireSupabase().storage.from("academic-question-images").download(path);
  if (error || !data) throw new Error("Gambar gagal diunduh. Cek koneksi, atau matikan \"Sertakan gambar\".");
  return new Uint8Array(await data.arrayBuffer());
}

// Focus inside the dialog so Escape works; a stable ref runs once.
const focusOnce = (node) => node?.focus();

export default function QuestionExportDialog({ questions, onClose }) {
  const [selection, setSelection] = useState({});
  const [withImages, setWithImages] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const options = exportOptions(questions, selection);
  // A topic picked earlier can drop out when the block changes; ignore it.
  const effective = selection.topic ? { ...selection, topic: selection.topic.filter((value) => options.topic.includes(value)) } : selection;
  const chosen = selectForExport(questions, effective);
  const imageCount = new Set(chosen.map((question) => question.image_path).filter(Boolean)).size;
  const zipped = withImages && imageCount > 0;

  const setField = (key, value) => setSelection((previous) => ({ ...previous, [key]: value }));
  const toggle = (key, value) => {
    const current = effective[key] ?? options[key];
    const next = current.includes(value) ? current.filter((item) => item !== value) : [...current, value];
    setField(key, next.length === options[key].length ? null : next);
  };

  const handleDownload = async () => {
    setBusy(true);
    setError("");
    try {
      const name = `4allx-soal-${new Date().toISOString().slice(0, 10)}`;
      if (zipped) downloadBlob(new Blob([await buildQuestionZip(chosen, loadImage)], { type: "application/zip" }), `${name}.zip`);
      else downloadBlob(new Blob([generateQuestionCsv(chosen)], { type: "text/csv;charset=utf-8;" }), `${name}.csv`);
      onClose();
    } catch (exportError) {
      setError(exportError.message || "Export gagal.");
      setBusy(false);
    }
  };

  return (
    <div className="hub-crud-modal-backdrop" onMouseDown={() => !busy && onClose()} onKeyDown={(event) => event.key === "Escape" && !busy && onClose()}>
      <section className="hub-crud-form hub-crud-modal hub-export-dialog" role="dialog" aria-modal="true" aria-label="Export soal" tabIndex={-1} ref={focusOnce} onMouseDown={(event) => event.stopPropagation()}>
        <div className="hub-crud-form-head"><span>EXPORT SOAL</span><button type="button" aria-label="Tutup" onClick={onClose} disabled={busy}><X /></button></div>

        <div className="hub-export-groups">
          {EXPORT_FIELDS.map(({ key, label }) => (
            <fieldset key={key} disabled={busy} className={`hub-export-group--${key}`}>
              <legend>{label}</legend>
              <label className="hub-export-option hub-export-option--all">
                <input type="checkbox" checked={!effective[key]} onChange={() => setField(key, effective[key] ? null : [])} />
                <span>Semua</span>
              </label>
              <div className="hub-export-list">
                {options[key].map((value) => (
                  <label className="hub-export-option" key={value}>
                    <input type="checkbox" checked={!effective[key] || effective[key].includes(value)} onChange={() => toggle(key, value)} />
                    <span>{key === "question_type" ? FORMAT_LABELS[value] || value : value}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
        </div>

        {error && <p className="hub-data-error" role="alert">{error}</p>}

        <div className="hub-export-footer">
          <label className="hub-export-option">
            <input type="checkbox" checked={withImages} onChange={(event) => setWithImages(event.target.checked)} disabled={busy} />
            <span>Sertakan gambar (ZIP)</span>
          </label>
          <span aria-live="polite">{chosen.length} soal · {imageCount} gambar</span>
          <button type="button" className="hub-export-download" onClick={handleDownload} disabled={busy || !chosen.length}>
            <Download size={14} aria-hidden="true" /> {busy ? "Menyiapkan…" : zipped ? "Download ZIP" : "Download CSV"}
          </button>
        </div>
      </section>
    </div>
  );
}
