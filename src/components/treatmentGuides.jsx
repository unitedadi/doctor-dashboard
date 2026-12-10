import * as React from "react";
import { API_BASE, DOCTOR_ID } from "../config.js";
import {
  archiveTreatmentGuide,
  downloadTreatmentGuidePdf,
  formatFileSize,
  listTreatmentGuides,
  uploadTreatmentGuideBatch,
} from "../lib/treatmentGuides.js";

const { useCallback, useEffect, useRef, useState } = React;

function formatUploadedAt(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Dubai",
  }).format(date);
}

function TreatmentGuidesView() {
  const { I, Topbar } = window.DD_UI;
  const fileInputRef = useRef(null);
  const [guides, setGuides] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [search, setSearch] = useState("");
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [medicationName, setMedicationName] = useState("");
  const [notes, setNotes] = useState("");
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(null);
  const [statusMessage, setStatusMessage] = useState("");
  const [uploadErrors, setUploadErrors] = useState([]);
  const [busyGuideId, setBusyGuideId] = useState(null);

  const loadGuides = useCallback(async (queryText = search) => {
    setLoading(true);
    setLoadError("");
    try {
      const items = await listTreatmentGuides({
        apiBase: API_BASE,
        doctorId: DOCTOR_ID,
        scope: "library",
        query: queryText,
      });
      setGuides(items);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "Could not load treatment guides.");
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadGuides(search);
    }, search ? 200 : 0);
    return () => window.clearTimeout(timer);
  }, [loadGuides, search]);

  const handleFileChange = (event) => {
    const files = Array.from(event.target.files || []);
    setSelectedFiles(files);
    setUploadErrors([]);
    setStatusMessage("");
  };

  const handleUpload = async (event) => {
    event.preventDefault();
    if (!selectedFiles.length || uploading) return;
    setUploading(true);
    setUploadErrors([]);
    setStatusMessage("");
    try {
      const result = await uploadTreatmentGuideBatch({
        apiBase: API_BASE,
        doctorId: DOCTOR_ID,
        files: selectedFiles,
        medicationName,
        notes,
        onProgress: setProgress,
      });
      if (result.uploaded.length) {
        setStatusMessage(
          `Uploaded ${result.uploaded.length} treatment guide PDF${result.uploaded.length === 1 ? "" : "s"}.`,
        );
      }
      if (result.failed.length) {
        setUploadErrors(result.failed.map((item) => `${item.filename}: ${item.error}`));
      } else {
        setSelectedFiles([]);
        setMedicationName("");
        setNotes("");
        if (fileInputRef.current) fileInputRef.current.value = "";
      }
      await loadGuides(search);
    } finally {
      setUploading(false);
      setProgress(null);
    }
  };

  const handleArchive = async (guide) => {
    if (!window.confirm(`Archive "${guide.title}"? It will no longer appear in the library.`)) return;
    setBusyGuideId(guide.guide_id);
    try {
      await archiveTreatmentGuide({
        apiBase: API_BASE,
        doctorId: DOCTOR_ID,
        guideId: guide.guide_id,
      });
      setGuides((prev) => prev.filter((item) => item.guide_id !== guide.guide_id));
    } catch (error) {
      window.alert(error instanceof Error ? error.message : "Could not archive treatment guide.");
    } finally {
      setBusyGuideId(null);
    }
  };

  return (
    <div className="treatment-guides-page">
      <Topbar
        title="Treatment guides"
        subtitle="Upload and manage clinical treatment guide PDFs for patients and support staff."
        search={search}
        onSearch={setSearch}
        searchPlaceholder="Search guides, medications, notes"
      />

      <div className="treatment-guides-layout">
        <section className="card treatment-guides-upload-card" aria-label="Upload treatment guide PDFs">
          <div className="treatment-guides-card-head">
            <div>
              <h2>Upload PDF guides</h2>
              <p>Select one or multiple PDF files at once (up to 15 MB per file).</p>
            </div>
          </div>

          <form className="treatment-guides-form" onSubmit={handleUpload}>
            <label className="treatment-guides-field">
              <span>PDF files</span>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/pdf,.pdf"
                multiple
                disabled={uploading}
                onChange={handleFileChange}
              />
            </label>

            {selectedFiles.length > 0 ? (
              <div className="treatment-guides-selected" role="status">
                <strong>{selectedFiles.length} PDF{selectedFiles.length === 1 ? "" : "s"} selected:</strong>
                <ul>
                  {selectedFiles.map((file, idx) => (
                    <li key={`${file.name}-${idx}`}>
                      <span>{file.name}</span>
                      <small>{formatFileSize(file.size)}</small>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            <div className="treatment-guides-meta-row">
              <label className="treatment-guides-field">
                <span>Medication or track (optional)</span>
                <input
                  type="text"
                  value={medicationName}
                  disabled={uploading}
                  onChange={(e) => setMedicationName(e.target.value)}
                  placeholder="e.g. Mounjaro 5mg, Wegovy, GLP-1"
                  maxLength={160}
                />
              </label>

              <label className="treatment-guides-field">
                <span>Notes for care team (optional)</span>
                <input
                  type="text"
                  value={notes}
                  disabled={uploading}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. Send after payment confirmation"
                  maxLength={500}
                />
              </label>
            </div>

            {progress ? (
              <p className="treatment-guides-status">
                Uploading {progress.current} of {progress.total}: {progress.filename}
              </p>
            ) : null}
            {statusMessage ? (
              <p className="treatment-guides-status success" role="status">{statusMessage}</p>
            ) : null}
            {uploadErrors.length > 0 ? (
              <div className="treatment-guides-status error" role="alert">
                {uploadErrors.map((msg, idx) => <div key={idx}>{msg}</div>)}
              </div>
            ) : null}

            <div className="treatment-guides-actions">
              <button
                type="submit"
                className="btn primary"
                disabled={uploading || selectedFiles.length === 0}
              >
                {uploading
                  ? "Uploading..."
                  : selectedFiles.length > 1
                    ? `Upload ${selectedFiles.length} PDFs`
                    : "Upload PDF"}
              </button>
              {selectedFiles.length > 0 && !uploading ? (
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => {
                    setSelectedFiles([]);
                    setUploadErrors([]);
                    if (fileInputRef.current) fileInputRef.current.value = "";
                  }}
                >
                  Clear selection
                </button>
              ) : null}
            </div>
          </form>
        </section>

        <section className="card treatment-guides-list-card" aria-label="Stored treatment guides">
          <div className="treatment-guides-card-head">
            <div>
              <h2>Stored treatment guides ({guides.length})</h2>
              <p>Available to doctors and support staff for patient delivery.</p>
            </div>
            <button type="button" className="btn-ghost" onClick={() => void loadGuides(search)} disabled={loading}>
              Refresh
            </button>
          </div>

          {loadError ? (
            <p className="treatment-guides-status error" role="alert">{loadError}</p>
          ) : loading ? (
            <p className="treatment-guides-empty">Loading treatment guides...</p>
          ) : guides.length === 0 ? (
            <p className="treatment-guides-empty">
              {search ? "No treatment guides match your search." : "No treatment guide PDFs uploaded yet."}
            </p>
          ) : (
            <div className="patient-lab-request-list">
              {guides.map((guide) => (
                <article className="patient-lab-request treatment-guide-row" key={guide.guide_id}>
                  <div>
                    <strong>{guide.title}</strong>
                    <span>
                      {[
                        guide.medication_name,
                        guide.filename,
                        formatFileSize(guide.size_bytes),
                        guide.uploaded_by?.display_name ? `Uploaded by ${guide.uploaded_by.display_name}` : "",
                        formatUploadedAt(guide.created_at),
                      ].filter(Boolean).join(" · ")}
                    </span>
                    {guide.notes ? <p>{guide.notes}</p> : null}
                  </div>
                  <div className="treatment-guide-row-actions">
                    <button
                      type="button"
                      className="btn-ghost"
                      onClick={() => downloadTreatmentGuidePdf({
                        apiBase: API_BASE,
                        pdfUrl: guide.pdf_url,
                        filename: guide.filename,
                      }).catch((err) => window.alert(err.message))}
                    >
                      {I.download} Download PDF
                    </button>
                    <button
                      type="button"
                      className="btn-ghost"
                      disabled={busyGuideId === guide.guide_id}
                      onClick={() => void handleArchive(guide)}
                    >
                      {busyGuideId === guide.guide_id ? "Archiving..." : "Archive"}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

window.DD_TreatmentGuidesView = TreatmentGuidesView;
