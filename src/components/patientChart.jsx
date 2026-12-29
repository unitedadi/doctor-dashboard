import { mergePatientNotes, noteSourceLabel } from "../lib/patientNotes.js";
import NoteVersions from "./NoteVersions.jsx";
import PrescriptionItems from "./PrescriptionItems.jsx";
import { BHealthPhoto } from "./BHealthPhoto.js";
import PatientDemographics from "./patientDemographics.jsx";
import * as React from "react";
import { API_BASE, DOCTOR_ID } from "../config.js";
import { authFetch, fetchJson } from "../lib/authFetch.js";
import { ConsultFollowUpPicker } from "./consultFollowUpPicker.jsx";
import {
  availableConsultOutcomes,
  buildConsultOutcomePayload,
  consultOutcomeAfterSave,
  consultOutcomeErrorMessage,
  defaultDubaiFollowUpValue,
} from "../lib/consultOutcome.js";
import {
  archiveTreatmentGuide,
  downloadTreatmentGuidePdf,
  formatFileSize,
  uploadTreatmentGuideBatch,
} from "../lib/treatmentGuides.js";

/* global React */
const { useEffect: useEffectPC, useMemo: useMemoPC, useState: useStatePC } = React;

function asArray(value) {
  return Array.isArray(value) ? value.filter(Boolean) : [];
}

function titleCase(value) {
  return String(value || "")
    .replace(/[_-]/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function formatDate(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "Asia/Dubai",
  }).format(date);
}

function formatShortDate(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "Asia/Dubai",
  }).format(date);
}

function formatDateTime(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Dubai",
  }).format(date);
}

async function downloadLabReport(reportUrl) {
  if (!reportUrl) return;
  const response = await authFetch(reportUrl.startsWith("http") ? reportUrl : `${API_BASE}${reportUrl}`);
  if (!response.ok) throw new Error("Could not open the lab report.");
  const blob = await response.blob();
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = "lab-results.pdf";
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 30000);
}

function PrescriptionPdfButton({ prescription, doctorId }) {
  const [error, setError] = useStatePC("");
  const [opening, setOpening] = useStatePC(false);
  async function open() {
    if (opening) return;
    setOpening(true); setError("");
    const tab = window.open("about:blank", "_blank");
    if (tab) tab.opener = null;
    try {
      const url = new URL(`${API_BASE}${prescription.pdf_url}`, window.location.origin);
      url.searchParams.set("doctor_id", doctorId || DOCTOR_ID);
      const response = await authFetch(url.toString());
      if (!response.ok) throw new Error("Could not open prescription PDF. Please try again.");
      const blobUrl = URL.createObjectURL(await response.blob());
      if (tab) tab.location.href = blobUrl;
      else { const link = document.createElement("a"); link.href = blobUrl; link.download = "prescription.pdf"; link.click(); }
      window.setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
    } catch (e) { tab?.close(); setError(e.message); }
    finally { setOpening(false); }
  }
  return <div><button type="button" disabled={opening} onClick={open}>{opening ? "Opening…" : "Open prescription PDF"}</button>{error && <p role="alert">{error}</p>}</div>;
}

function LabRequestsSummary({ requests }) {
  const items = asArray(requests);
  if (!items.length) return null;
  return (
    <ChartSection title="Lab requests" subtitle="Tests prescribed by the doctor and their current journey state.">
      <div className="patient-lab-request-list">
        {items.map((request) => {
          const selection = request.selection || {};
          const packageName = selection.package?.name || "Custom lab tests";
          const biomarkers = asArray(selection.biomarkers).map((item) => item.name).filter(Boolean);
          return (
            <article className="patient-lab-request" key={request.lab_request_id}>
              <div>
                <strong>{packageName}</strong>
                <span>{titleCase(request.status)} · {titleCase(request.source_platform)} · {formatDateTime(request.updated_at || request.created_at)}</span>
                {biomarkers.length ? <p>{biomarkers.join(", ")}</p> : null}
                {request.doctor_note ? <p>Doctor note: {request.doctor_note}</p> : null}
              </div>
              {request.report_url ? (
                <button type="button" className="btn-ghost" onClick={() => downloadLabReport(request.report_url).catch((err) => window.alert(err.message))}>
                  Download results
                </button>
              ) : null}
            </article>
          );
        })}
      </div>
    </ChartSection>
  );
}

function LabResultHandoffs({ reports }) {
  const items = asArray(reports);
  if (!items.length) return null;
  return (
    <ChartSection title="Shared lab results" subtitle="Reports shared for this patient's consultations.">
      <div className="patient-lab-request-list">
        {items.map((report) => (
          <article className="patient-lab-request" key={report.note_id}>
            <div><strong>Lab report · {report.order_id}</strong><span>{formatDateTime(report.created_at)}</span></div>
            <button type="button" className="btn-ghost" onClick={() => downloadLabReport(report.report_url).catch((err) => window.alert(err.message))}>
              Download results
            </button>
          </article>
        ))}
      </div>
    </ChartSection>
  );
}

function PatientTreatmentGuides({ patientId, guides, onUpdated }) {
  const items = asArray(guides);
  const [uploading, setUploading] = useStatePC(false);
  const [status, setStatus] = useStatePC("");
  const [error, setError] = useStatePC("");
  const [busyId, setBusyId] = useStatePC(null);
  const inputRef = React.useRef(null);

  const handleSelectFiles = async (event) => {
    const files = Array.from(event.target.files || []);
    if (!files.length || !patientId || uploading) return;
    setUploading(true);
    setStatus("");
    setError("");
    try {
      const result = await uploadTreatmentGuideBatch({
        apiBase: API_BASE,
        doctorId: DOCTOR_ID,
        patientId,
        files,
      });
      if (result.uploaded.length) {
        setStatus(`Uploaded ${result.uploaded.length} treatment guide PDF${result.uploaded.length === 1 ? "" : "s"}.`);
        onUpdated?.();
      }
      if (result.failed.length) {
        setError(result.failed.map((f) => `${f.filename}: ${f.error}`).join(" "));
      }
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const handleArchive = async (guide) => {
    if (!window.confirm(`Archive "${guide.title}" from this patient's chart?`)) return;
    setBusyId(guide.guide_id);
    try {
      await archiveTreatmentGuide({
        apiBase: API_BASE,
        doctorId: DOCTOR_ID,
        patientId,
        guideId: guide.guide_id,
      });
      onUpdated?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not archive treatment guide.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <ChartSection
      title="Treatment guides"
      subtitle="Upload personalized treatment guide PDFs for this patient."
      action={
        <label className="btn-ghost treatment-guide-upload-trigger">
          {uploading ? "Uploading..." : "Upload PDF(s)"}
          <input
            ref={inputRef}
            type="file"
            accept="application/pdf,.pdf"
            multiple
            disabled={uploading || !patientId}
            onChange={handleSelectFiles}
            hidden
          />
        </label>
      }
    >
      {status ? <p className="treatment-guides-status success" role="status">{status}</p> : null}
      {error ? <p className="treatment-guides-status error" role="alert">{error}</p> : null}
      {items.length ? (
        <div className="patient-lab-request-list">
          {items.map((guide) => (
            <article className="patient-lab-request treatment-guide-row" key={guide.guide_id}>
              <div>
                <strong>{guide.title}</strong>
                <span>
                  {[
                    guide.medication_name,
                    guide.filename,
                    formatFileSize(guide.size_bytes),
                    formatDateTime(guide.created_at),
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
                  Download PDF
                </button>
                <button
                  type="button"
                  className="btn-ghost"
                  disabled={busyId === guide.guide_id}
                  onClick={() => void handleArchive(guide)}
                >
                  {busyId === guide.guide_id ? "Archiving..." : "Archive"}
                </button>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <EmptyInline>No treatment guide PDFs uploaded for this patient yet.</EmptyInline>
      )}
    </ChartSection>
  );
}

function formatMoneyFils(value) {
  const amount = Number(value || 0);
  if (!Number.isFinite(amount) || amount <= 0) return "";
  return `AED ${(amount / 100).toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
}

function trackLabel(value) {
  const normalized = String(value || "").toLowerCase();
  if (normalized === "weight-loss" || normalized === "weight_loss") return "Weight Loss";
  if (normalized === "peptides") return "Peptides";
  if (normalized === "quickwlp" || normalized === "quick-wlp") return "Quick Consult";
  return value ? titleCase(value) : "Rx";
}

function actorRoleLabel(value) {
  const normalized = String(value || "").trim();
  if (!normalized) return "Clinical team";
  if (normalized === "SUPER_ADMIN") return "Super admin";
  if (normalized === "CLINICAL_ADMIN") return "Clinical admin";
  return titleCase(normalized);
}

function itemLineLabel(item) {
  return `${item.name || item.title || "Medication"}${Number(item.quantity || 1) > 1 ? ` x${Number(item.quantity || 1)}` : ""}`;
}

function itemLabel(items) {
  return asArray(items).map(itemLineLabel).join(", ");
}

function PrescriptionTitle({ prescription }) {
  return (
    <strong>
      <PrescriptionItems items={prescription.items} label={itemLineLabel}>
        {itemLabel(prescription.items) || prescription.title || "Prescription"}
      </PrescriptionItems>
    </strong>
  );
}

const pendingCharts = new Map();
function fetchPatientChart(patientId, force = false) {
  const url = `${API_BASE}/doctor/patients/${encodeURIComponent(patientId)}/chart?doctor_id=${DOCTOR_ID}`;
  if (force || !pendingCharts.has(url)) {
    const pending = fetchJson(url).finally(() => {
      if (pendingCharts.get(url) === pending) pendingCharts.delete(url);
    });
    pendingCharts.set(url, pending);
  }
  return pendingCharts.get(url);
}

function createDoctorNote(patientId, body) {
  return fetchJson(`${API_BASE}/doctor/patients/${encodeURIComponent(patientId)}/notes?doctor_id=${DOCTOR_ID}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

function updateClinicalProfile(patientId, body) {
  return fetchJson(`${API_BASE}/doctor/patients/${encodeURIComponent(patientId)}/clinical-profile?doctor_id=${DOCTOR_ID}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

function recordConsultOutcome(appointmentId, body) {
  return fetchJson(`${API_BASE}/doctor/appointments/${encodeURIComponent(appointmentId)}/outcome`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      doctor_id: DOCTOR_ID,
      ...body,
    }),
  });
}

function numberOrNull(value) {
  const trimmed = String(value ?? "").trim();
  if (!trimmed) return null;
  const number = Number(trimmed);
  return Number.isFinite(number) && number > 0 ? number : null;
}

function multilineToList(value) {
  return String(value || "")
    .split(/\n|,/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function humanizeAnswerKey(value) {
  return String(value || "")
    .replace(/^q[_-]?\d+[_-]?/i, "")
    .replace(/[_-]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase()
    .replace(/\b\w/g, (char) => char.toUpperCase()) || "Answer";
}

function humanizeAnswerValue(value) {
  if (value === null || value === undefined || value === "") return "";
  if (Array.isArray(value)) {
    return value.map(humanizeAnswerValue).filter(Boolean).join(", ");
  }
  if (typeof value === "object") {
    return Object.entries(value)
      .map(([key, entry]) => {
        const rendered = humanizeAnswerValue(entry);
        return rendered ? `${humanizeAnswerKey(key)}: ${rendered}` : "";
      })
      .filter(Boolean)
      .join(" · ");
  }
  const raw = String(value).trim();
  if (!raw) return "";
  return raw
    .replace(/[_-]/g, " ")
    .replace(/\s+/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

const REFILL_ANSWER_LABELS = {
  dosage_adjustment: {
    STAY_CURRENT_DOSE: "Stay on current dose",
    INCREASE_DOSE: "Increase dose",
    LOWER_DOSE: "Lower dose",
    DISCUSS_BY_PHONE: "Discuss by phone",
  },
  delivery_experience: {
    EXTREMELY_SATISFIED: "Extremely satisfied",
    SATISFIED: "Satisfied",
    NEUTRAL: "Neutral",
    DISSATISFIED: "Dissatisfied",
  },
  weight_loss_last_month: {
    LESS_THAN_4KG: "Less than 4 kg",
    FOUR_TO_SEVEN_KG: "4 kg to 7 kg",
    EIGHT_TO_TWELVE_KG: "8 kg to 12 kg",
    MORE_THAN_TWELVE_KG: "More than 12 kg",
  },
  side_effects: {
    NONE: "None reported",
    MILD: "Mild",
    MODERATE: "Moderate",
    SEVERE: "Severe",
  },
};

function readAnswer(source, keys) {
  for (const key of keys) {
    const value = source?.[key] ?? source?.answers_json?.[key];
    if (value !== null && value !== undefined && value !== "") return value;
  }
  return "";
}

function refillAnswerLabel(group, value) {
  if (value === null || value === undefined || value === "") return "";
  return REFILL_ANSWER_LABELS[group]?.[value] || humanizeAnswerValue(value);
}

function formatWeight(value) {
  if (value === null || value === undefined || value === "") return "";
  return /kg\b/i.test(String(value)) ? String(value) : `${value} kg`;
}

function assessmentKindLabel(value) {
  const normalized = String(value || "").toLowerCase();
  if (normalized === "weight-loss" || normalized === "weight_loss") return "Weight Loss";
  if (normalized === "peptides") return "Peptides";
  if (normalized === "generic") return "Generic";
  return value ? humanizeAnswerKey(value) : "Assessment";
}

function assessmentAnswerPairs(submission) {
  const labels = new Map(asArray(submission?.ordered_answers).map((answer) => [answer.question_id, answer.label]));
  return Object.entries(submission?.answers || {})
    .map(([key, value]) => ({
      key,
      label: labels.get(key) || humanizeAnswerKey(key),
      value: humanizeAnswerValue(value),
    }))
    .filter((item) => item.value);
}

function assessmentAnswerGroup(key) {
  const normalized = String(key || "").toLowerCase();
  if (/(goal|target|motivation|barrier|reason)/.test(normalized)) return "Goals";
  if (/(allerg|condition|medical|contra|pregnan|breast|thyroid|pancrea|cancer)/.test(normalized)) return "Safety";
  if (/(activity|exercise|diet|meal|sleep|alcohol|smok|body|shape|lifestyle)/.test(normalized)) return "Lifestyle";
  if (/(preferred|medication|medicine|drug|dose|mounjaro|wegovy|peptide)/.test(normalized)) return "Medication Preference";
  if (/(side|symptom|risk|history|surgery)/.test(normalized)) return "Risk Flags";
  return "Other";
}

function groupedAssessmentPairs(pairs) {
  const order = ["Goals", "Safety", "Lifestyle", "Medication Preference", "Risk Flags", "Other"];
  const groups = new Map(order.map((label) => [label, []]));
  pairs.forEach((pair) => {
    const label = assessmentAnswerGroup(pair.key);
    groups.get(label).push(pair);
  });
  return order
    .map((label) => ({ label, items: groups.get(label) || [] }))
    .filter((group) => group.items.length);
}

const NOTE_CATEGORIES = [
  { value: "CLINICAL_NOTE", label: "Clinical note" },
  { value: "MEDICATION_DECISION", label: "Medication decision" },
  { value: "SAFETY_RISK", label: "Safety/risk" },
  { value: "FOLLOW_UP", label: "Follow-up" },
  { value: "ADMIN_HANDOFF", label: "Handoff note" },
];
const PATIENT_HUB_NOTE_CATEGORIES = NOTE_CATEGORIES.filter((category) => (
  category.value === "CLINICAL_NOTE" || category.value === "ADMIN_HANDOFF"
));

function noteCategoryLabel(value) {
  return NOTE_CATEGORIES.find((item) => item.value === value)?.label || "Clinical note";
}

function consultOutcomeLabel(value) {
  const normalized = String(value || "").toUpperCase();
  return availableConsultOutcomes("").find((option) => option.value === normalized)?.label || titleCase(value || "Outcome");
}

function NoteCategoryPicker({ value, onChange, compact = false, categories = NOTE_CATEGORIES }) {
  return (
    <div className={compact ? "doctor-note-category-pills compact" : "doctor-note-category-pills"} aria-label="Note category">
      {categories.map((category) => (
        <button
          key={category.value}
          type="button"
          className={value === category.value ? "active" : ""}
          onClick={() => onChange(category.value)}
        >
          {category.label}
        </button>
      ))}
    </div>
  );
}

function clinicalActionLabel(value) {
  const normalized = String(value || "").toUpperCase();
  if (normalized === "CONSULTATION_COMPLETED") return "Completed consult";
  if (normalized === "CONSULTATION_OUTCOME_RECORDED") return "Recorded outcome";
  if (normalized === "CONSULTATION_NO_SHOW") return "Marked no-show";
  if (normalized === "PRESCRIPTION_ISSUED") return "Issued prescription";
  if (normalized === "PRESCRIPTION_REISSUED") return "Re-issued prescription";
  if (normalized === "CLINICAL_PROFILE_EDITED") return "Edited profile";
  if (normalized === "DOCTOR_NOTE_ADDED") return "Added note";
  return value ? titleCase(value) : "Clinical action";
}

function clinicalActionTone(value) {
  const normalized = String(value || "").toUpperCase();
  if (normalized.includes("NO_SHOW")) return "warn";
  if (normalized.includes("OUTCOME")) return "profile";
  if (normalized.includes("PRESCRIPTION")) return "prescription";
  if (normalized.includes("PROFILE")) return "profile";
  if (normalized.includes("NOTE")) return "note";
  return "consult";
}

function clinicalActionContext(event) {
  const context = event?.context || {};
  const changedFields = asArray(context.changed_fields)
    .map((field) => humanizeAnswerKey(field))
    .join(", ");
  if (context.outcome) return consultOutcomeLabel(context.outcome);
  if (changedFields) return `Updated ${changedFields}`;
  if (context.reason) return `Reason: ${String(context.reason).trim()}`;
  if (context.note_category) return noteCategoryLabel(context.note_category);
  if (context.track_key) return trackLabel(context.track_key);
  if (context.source) return humanizeAnswerValue(context.source);
  if (context.context_type) return titleCase(context.context_type);
  return titleCase(event?.subject_type || "Clinical record");
}

function EmptyInline({ children }) {
  return <div className="inline-empty">{children}</div>;
}

function ChartSection({ title, subtitle, action, children, className = "" }) {
  return (
    <section className={`patient-chart-section ${className}`.trim()}>
      <div className="patient-chart-section-head">
        <div>
          <h3>{title}</h3>
          {subtitle ? <p>{subtitle}</p> : null}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

function ChartFact({ label, value }) {
  if (value === null || value === undefined || value === "") return null;
  return (
    <div className="patient-chart-fact">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function compactDateOrNone(value, fallback = "Not available") {
  return formatDate(value) || fallback;
}

function latestRefillStatus(refills) {
  const refill = asArray(refills)[0];
  if (!refill) return "Not due";
  const status = String(refill.status || "").toUpperCase();
  if (status === "PENDING_REVIEW") return "Review due";
  return [titleCase(refill.status || "Refill"), formatDate(refill.reviewed_at || refill.submitted_at)].filter(Boolean).join(" · ");
}

function CareSummaryStrip({ medication, latestPrescription, latestDelivery, refills }) {
  return (
    <div className="patient-care-summary-strip" aria-label="Patient care summary">
      <ChartFact label="Current medication" value={medication?.name || itemLabel(latestPrescription?.items) || "Not listed"} />
      <ChartFact label="Last prescription" value={latestPrescription ? compactDateOrNone(latestPrescription.issued_at) : "Not issued"} />
      <ChartFact label="Last delivery" value={latestDelivery ? compactDateOrNone(latestDelivery.delivered_at || latestDelivery.paid_at) : "No paid order"} />
      <ChartFact label="Refill / follow-up" value={latestRefillStatus(refills)} />
    </div>
  );
}

function refillDetailRows(refill) {
  return [
    {
      label: "Dose request",
      value: refillAnswerLabel("dosage_adjustment", readAnswer(refill, ["dosage_adjustment", "dose_adjustment", "dosePreference", "dose_preference"])),
    },
    {
      label: "Side effects",
      value: refillAnswerLabel("side_effects", readAnswer(refill, ["side_effects", "sideEffects"])),
    },
    {
      label: "Weight change",
      value: refillAnswerLabel("weight_loss_last_month", readAnswer(refill, ["weight_loss_last_month", "total_progress", "weight_loss_range", "progress"])),
    },
    {
      label: "Current weight",
      value: formatWeight(readAnswer(refill, ["current_weight_kg", "current_weight", "weight_kg"])),
    },
    {
      label: "Delivery experience",
      value: refillAnswerLabel("delivery_experience", readAnswer(refill, ["delivery_experience", "delivery_rating", "experience"])),
    },
    ...Object.entries(refill.answers_json || {})
      .filter(([key]) => ![
        "dosage_adjustment", "dose_adjustment", "dosePreference", "dose_preference",
        "side_effects", "sideEffects", "weight_loss_last_month", "total_progress", "weight_loss_range", "progress",
        "current_weight_kg", "current_weight", "weight_kg", "delivery_experience", "delivery_rating", "experience",
        "doctor_message", "message_to_doctor", "message",
      ].includes(key))
      .map(([key, value]) => ({ label: humanizeAnswerKey(key), value: humanizeAnswerValue(value) })),
  ].filter((row) => row.value);
}

function RefillRequestSummary({ refills }) {
  const visibleRefills = asArray(refills);
  if (!visibleRefills.length) return null;
  return (
    <ChartSection title="Refill request details" subtitle="Patient-submitted answers for dose, progress, side effects, and weight.">
      <div className="patient-refill-review-list">
        {visibleRefills.map((refill, index) => {
          const rows = refillDetailRows(refill);
          const message = readAnswer(refill, ["doctor_message", "message_to_doctor", "message"]);
          return (
            <article className="patient-refill-review-card" key={refill.refill_request_id || refill.id || index}>
              <div className="patient-refill-review-head">
                <div>
                  <strong>{refill.current_medication || refill.source_product_name || refill.medication_name || "Weight loss refill"}</strong>
                  <span>{[titleCase(refill.status || "Refill"), formatDateTime(refill.submitted_at)].filter(Boolean).join(" · ")}</span>
                </div>
              </div>
              {rows.length ? (
                <div className="patient-refill-answer-grid">
                  {rows.map((row) => (
                    <div key={row.label}>
                      <span>{row.label}</span>
                      <strong>{row.value}</strong>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyInline>No refill answers are available in this chart yet.</EmptyInline>
              )}
              {message ? (
                <div className="patient-refill-message">
                  <span>Message to doctor</span>
                  <p>{message}</p>
                </div>
              ) : null}
            </article>
          );
        })}
      </div>
    </ChartSection>
  );
}

function chartPatientActionPayload(chart) {
  const patient = chart?.patient || {};
  return {
    id: patient.id || "",
    customerId: patient.customer_id || "",
    customer_id: patient.customer_id || "",
    name: patient.name || "Patient",
    phone: patient.phone || "",
    email: patient.email || "",
  };
}

function primaryTrack(chart) {
  return chart?.program?.track_keys?.[0] || chart?.prescriptions?.[0]?.track_key || "weight-loss";
}

function chartSourceLabel(chart, context) {
  const source = String(context?.appointment?.source || context?.task?.source || chart?.program?.source || chart?.patient?.source || "").toLowerCase();
  if (source === "quickwlp" || source === "quick_wlp" || source === "quick-consult") return "Quick Consult";
  if (source === "rx") return "Lifestyle Rx";
  return "";
}

function isQuickConsultChart(chart, context) {
  return chartSourceLabel(chart, context) === "Quick Consult";
}

// Prescriber-only: the backend refuses anyone who is not the signed-in prescribing doctor.
function WithdrawPrescriptionButton({ prescription, onWithdrawn }) {
  const [open, setOpen] = useStatePC(false);
  const [reason, setReason] = useStatePC("");
  const [saving, setSaving] = useStatePC(false);
  const [error, setError] = useStatePC("");
  const label = prescription.rx_number || "this prescription";
  if (!open) return <button type="button" onClick={() => { setOpen(true); setError(""); }}>Withdraw</button>;
  const submit = async () => {
    const trimmed = reason.trim();
    if (trimmed.length < 5) { setError("Please write the reason (at least 5 characters)."); return; }
    setSaving(true);
    setError("");
    try {
      await fetchJson(`${API_BASE}/doctor/prescriptions/${encodeURIComponent(prescription.id)}/withdraw`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: trimmed, doctor_id: DOCTOR_ID || undefined }),
      });
      setOpen(false);
      setReason("");
      await onWithdrawn?.();
    } catch (err) {
      const code = String(err?.payload?.error || err?.message || "");
      setError(code.includes("already_paid") ? "This prescription is already paid and cannot be withdrawn."
        : code.includes("payment_processing") ? "A payment is in progress on this prescription. Try again shortly."
        : code.includes("not_prescribing_doctor") || code.includes("mismatch") ? "Only the prescribing doctor can withdraw this prescription."
        : "Could not withdraw the prescription. Please try again.");
    } finally {
      setSaving(false);
    }
  };
  return (
    <div className="prescription-withdraw-form">
      <label>
        <span>Reason for withdrawing {label} (kept on record)</span>
        <textarea rows={2} value={reason} onChange={(event) => setReason(event.target.value)} disabled={saving} />
      </label>
      {error ? <p className="form-error">{error}</p> : null}
      <div>
        <button type="button" onClick={submit} disabled={saving}>{saving ? "Withdrawing…" : "Confirm withdraw"}</button>
        <button type="button" className="btn-ghost" onClick={() => setOpen(false)} disabled={saving}>Cancel</button>
      </div>
    </div>
  );
}

function prescriptionStatusLabel(prescription) {
  const status = String(prescription?.status || "").toUpperCase();
  if (status === "PUBLISHED") return "Issued, unpaid";
  if (status === "ISSUED") return "Issued, unpaid";
  if (prescription?.withdrawal) return "Withdrawn";
  if (status === "ACTIVE") return "Active";
  if (status === "SUPERSEDED") return "Re-issued";
  return titleCase(prescription?.status || "Issued");
}

function medicationStatusLabel(delivery) {
  if (delivery?.delivered_at) return "Delivered";
  if (delivery?.paid_at) return "Paid";
  return titleCase(delivery?.status || "Medication order");
}

function lifecycleKey(value) {
  return String(value?.key || value?.state || "").trim().toUpperCase();
}

function lifecycleLabel(value, fallback = "") {
  return String(value?.label || "").trim() || titleCase(lifecycleKey(value) || fallback);
}

function lifecyclePaymentLabel(chart, latestPrescription, latestDelivery) {
  const payment = chart?.lifecycle?.payment;
  if (payment?.label) return payment.label;
  if (lifecycleKey(payment) === "PAID") return "Paid";
  if (lifecycleKey(payment) === "UNPAID") return "Unpaid";
  if (latestDelivery?.paid_at) return "Paid";
  return latestPrescription ? "Unpaid" : "Not started";
}

function lifecycleFulfillmentLabel(chart, latestDelivery) {
  const fulfillment = chart?.lifecycle?.fulfillment;
  if (fulfillment?.label) return fulfillment.label;
  const key = lifecycleKey(fulfillment);
  if (key === "DELIVERED") return "Delivered";
  if (key === "NOT_STARTED") return "Not started";
  if (key) return titleCase(key);
  return latestDelivery ? medicationStatusLabel(latestDelivery) : "No paid order";
}

function consultationStatus(consultation) {
  const status = String(consultation?.status || consultation?.consultation_status || "").toUpperCase();
  if (status === "NO_SHOW" || status === "NO SHOW") return "no_show";
  if (
    consultation?.completed_at ||
    consultation?.completedAt ||
    status === "COMPLETED" ||
    status === "COMPLETE" ||
    status === "CONSULTATION_COMPLETED"
  ) return "completed";
  if (consultation?.scheduled_at) return "scheduled";
  return "none";
}

function consultationCompleted(consultation) {
  return consultationStatus(consultation) === "completed";
}

function chartHasCompletedConsult(chart) {
  return asArray(chart?.consultations).some(consultationCompleted);
}

function chartHasPaidMedication(chart) {
  const paymentKey = lifecycleKey(chart?.lifecycle?.payment);
  if (paymentKey) return paymentKey === "PAID";
  return asArray(chart?.medication_delivery).some((delivery) => Boolean(delivery?.paid_at || delivery?.delivered_at));
}

function pendingRefill(chart) {
  return asArray(chart?.refills).find((refill) => String(refill?.status || "").toUpperCase() === "PENDING_REVIEW") || null;
}

function contextCanPrescribe(context) {
  return Boolean(context?.prescribable?.canPrescribe || context?.prescribable?.can_prescribe);
}

function nextActionKey(value) {
  return String(value?.key || value?.action || "").toUpperCase();
}

function isRecordOutcomeAction(action) {
  return nextActionKey(action) === "RECORD_CONSULT_OUTCOME";
}

function contextAppointmentId(context, chart) {
  return (
    context?.appointment?.id ||
    context?.task?.appointmentId ||
    context?.task?.appointment_id ||
    context?.task?.sourceId ||
    context?.task?.source_id ||
    asArray(chart?.consultations)[0]?.id ||
    ""
  );
}

function contextCompletedAt(context) {
  return context?.prescribable?.latestCompletedAt || context?.prescribable?.latest_completed_at || "";
}

function prescriptionActionForChart({ chart, medication }) {
  if (pendingRefill(chart)) return { label: "Review refill", mode: "refill", enabled: true };
  if (chartHasPaidMedication(chart) || medication) return { label: "Follow-up prescription", mode: "followup", enabled: true };
  return { label: "Issue prescription", mode: "issue", enabled: true };
}

function buildLifecycle(chart, context = {}) {
  const taskCategory = String(context?.task?.category || "").toLowerCase();
  const canPrescribe = contextCanPrescribe(context);
  const needsOutcome = taskCategory === "needs_outcome" || String(context?.task?.action || "").toUpperCase() === "RECORD_CONSULT_OUTCOME";
  const consultation = chart?.consultations?.[0];
  const prescription = chart?.prescriptions?.[0];
  const delivery = chart?.medication_delivery?.[0];
  const backendPayment = chart?.lifecycle?.payment;
  const backendFulfillment = chart?.lifecycle?.fulfillment;
  const refill = chart?.refills?.[0];
  const prescriptionStatus = String(prescription?.status || "").toUpperCase();
  let consultState = consultationStatus(consultation);
  let consultMeta = consultation?.completed_at || consultation?.no_show_at || consultation?.scheduled_at;
  if (canPrescribe || taskCategory === "needs_prescription" || taskCategory === "refill_review" || needsOutcome) {
    consultState = "completed";
    consultMeta = context?.task?.occurredAt || contextCompletedAt(context) || consultMeta;
  }
  if (taskCategory === "message_needs_response" && consultState === "none") {
    consultMeta = context?.task?.occurredAt || consultMeta;
  }
  const paymentKey = lifecycleKey(backendPayment);
  const fulfillmentKey = lifecycleKey(backendFulfillment);
  const delivered = fulfillmentKey ? fulfillmentKey === "DELIVERED" : Boolean(delivery?.delivered_at);
  const paid = paymentKey ? paymentKey === "PAID" : Boolean(delivery?.paid_at || delivery?.delivered_at);
  const issued = Boolean(prescription?.issued_at || prescription?.id);
  const refillPending = String(refill?.status || "").toUpperCase() === "PENDING_REVIEW";
  const outcome = consultation?.outcome || consultation?.consultation_outcome || "";

  return [
    {
      label: "Consultation",
      meta: consultState === "completed"
        ? formatDateTime(consultMeta) || "Completed"
        : consultState === "no_show"
          ? formatDateTime(consultMeta) || "No-show"
          : consultMeta
            ? formatDateTime(consultMeta)
            : "Not scheduled",
      state: consultState === "no_show" ? "risk" : consultState === "completed" ? "done" : consultState === "scheduled" ? "current" : "pending",
    },
    {
      label: "Outcome",
      meta: needsOutcome ? "Record decision" : outcome ? titleCase(outcome) : "Not provided",
      state: needsOutcome ? "current" : outcome ? "done" : "pending",
    },
    {
      label: "Prescription",
      meta: issued
        ? formatDateTime(prescription?.issued_at) || prescriptionStatusLabel(prescription)
        : consultState === "completed"
          ? "Doctor decision needed"
          : consultState === "no_show"
            ? "No-show"
            : "Waiting for consult",
      state: issued ? "done" : !needsOutcome && consultState === "completed" ? "current" : "pending",
    },
    {
      label: "Payment",
      meta: backendPayment
        ? formatDateTime(backendPayment.at) || lifecycleLabel(backendPayment, paid ? "Paid" : "Payment")
        : paid
          ? formatDateTime(delivery?.paid_at) || "Paid"
          : issued
            ? "Issued but unpaid"
            : "Not started",
      state: paid ? "done" : issued ? "current" : "pending",
    },
    {
      label: "Delivery",
      meta: backendFulfillment
        ? formatDateTime(backendFulfillment.at) || lifecycleLabel(backendFulfillment, delivered ? "Delivered" : "Delivery")
        : delivered
          ? formatDateTime(delivery?.delivered_at)
          : paid
            ? "Awaiting delivery"
            : "Not delivered",
      state: delivered ? "done" : paid ? "current" : "pending",
    },
    {
      label: "Refill",
      meta: refillPending
        ? formatDateTime(refill?.submitted_at) || "Review due"
        : delivered
          ? "Track next clinical need"
          : consultState === "no_show"
            ? "Rebook if needed"
            : "Not due",
      state: refillPending ? "current" : "pending",
    },
  ];
}

function currentCareState({ chart, context, nextAction, medication, latestPrescription, latestDelivery }) {
  const consultation = asArray(chart?.consultations)[0];
  const taskCategory = String(context?.task?.category || "").toLowerCase();
  const canPrescribe = contextCanPrescribe(context);
  const needsOutcome = isRecordOutcomeAction(nextAction) || taskCategory === "needs_outcome" || String(context?.task?.action || "").toUpperCase() === "RECORD_CONSULT_OUTCOME";
  const nextActionLabel = String(nextAction?.label || "").trim();
  const nextActionIsNoop = !nextActionLabel || nextActionLabel.toLowerCase() === "no doctor action needed";
  const consultState = canPrescribe || needsOutcome || taskCategory === "needs_prescription" || taskCategory === "refill_review"
    ? "completed"
    : consultationStatus(consultation);
  const issued = Boolean(latestPrescription?.issued_at || latestPrescription?.id);
  const payment = chart?.lifecycle?.payment;
  const fulfillment = chart?.lifecycle?.fulfillment;
  const paymentKey = lifecycleKey(payment);
  const fulfillmentKey = lifecycleKey(fulfillment);
  const paid = paymentKey ? paymentKey === "PAID" : Boolean(latestDelivery?.paid_at || latestDelivery?.delivered_at);
  const delivered = fulfillmentKey ? fulfillmentKey === "DELIVERED" : Boolean(latestDelivery?.delivered_at);
  const refill = pendingRefill(chart);

  if (refill) return "Refill review due";
  if (needsOutcome) return "Consultation outcome needed";
  if (delivered) return "Medication delivered";
  if (paid) return lifecycleLabel(fulfillment, "Paid, awaiting delivery") || "Paid, awaiting delivery";
  if (paymentKey === "UNPAID") return payment?.label || "Prescription issued, unpaid";
  if (issued) return "Prescription issued, unpaid";
  if (canPrescribe) return "Ready for prescription";
  if (!nextActionIsNoop) return nextActionLabel;
  if (consultState === "completed") return "Ready for prescription";
  if (consultState === "no_show") return "No-show";
  if (consultState === "scheduled") return "Consult scheduled";
  if (medication) return "On treatment";
  return "No doctor action needed";
}

function CareStatePanel({
  chart,
  context,
  nextAction,
  medication,
  latestPrescription,
  latestDelivery,
}) {
  const state = currentCareState({ chart, context, nextAction, medication, latestPrescription, latestDelivery });
  return (
    <section className="patient-care-state-panel">
      <div className="patient-care-state-primary">
        <span>Current care state</span>
        <strong>{state}</strong>
      </div>
      <div className="patient-care-state-grid">
        <ChartFact label="Medication" value={medication?.name || itemLabel(latestPrescription?.items) || "Not listed"} />
        <ChartFact label="Prescription" value={latestPrescription ? prescriptionStatusLabel(latestPrescription) : "Not issued"} />
        <ChartFact label="Payment" value={lifecyclePaymentLabel(chart, latestPrescription, latestDelivery)} />
        <ChartFact label="Delivery" value={lifecycleFulfillmentLabel(chart, latestDelivery)} />
      </div>
    </section>
  );
}

function PrescriptionGuardrails({
  clinical,
  chart,
  medication,
  latestPrescription,
  latestDelivery,
  safetyOnly = false,
}) {
  const allergies = asArray(clinical?.allergies);
  const conditions = asArray(clinical?.conditions);
  const activeMedication = medication?.name || asArray(clinical?.current_medications)[0]?.name || "";
  const prescriptionItems = itemLabel(latestPrescription?.items);
  const fulfillment = chart?.lifecycle?.fulfillment;
  const fulfillmentKey = lifecycleKey(fulfillment);
  const deliveryStatusText = fulfillment
    ? `${lifecycleFulfillmentLabel(chart, latestDelivery)}${fulfillment.at ? ` · ${formatDate(fulfillment.at)}` : ""}`
    : latestDelivery
      ? `${medicationStatusLabel(latestDelivery)}${latestDelivery.delivered_at || latestDelivery.paid_at ? ` · ${formatDate(latestDelivery.delivered_at || latestDelivery.paid_at)}` : ""}`
    : "No paid medication order";

  const allRows = [
    {
      label: "Allergies",
      value: allergies.length ? allergies.join(", ") : "None reported",
      tone: allergies.length ? "warn" : "clear",
    },
    {
      label: "Conditions",
      value: conditions.length ? conditions.join(", ") : "None reported",
      tone: conditions.length ? "warn" : "clear",
    },
    {
      label: "Current medication",
      value: activeMedication || "Not listed",
      tone: activeMedication ? "review" : "clear",
    },
    {
      label: "Last prescription",
      value: latestPrescription
        ? [prescriptionStatusLabel(latestPrescription), prescriptionItems, formatDate(latestPrescription.issued_at)].filter(Boolean).join(" · ")
        : "No prescription history",
      tone: latestPrescription ? "review" : "clear",
    },
    {
      label: "Medication order",
      value: deliveryStatusText,
      tone: fulfillmentKey === "PAID_AWAITING_DELIVERY" || (latestDelivery?.paid_at && !latestDelivery?.delivered_at) ? "warn" : fulfillment || latestDelivery ? "review" : "clear",
    },
  ];
  const rows = safetyOnly ? allRows.slice(0, 2) : allRows;

  return (
    <ChartSection
      title={safetyOnly ? "Safety check" : "Prescription guardrails"}
      subtitle={safetyOnly ? "Allergies and conditions to clear before prescribing." : "Check these before issuing or re-issuing."}
      className="patient-guardrails-section">
      <div className="patient-guardrail-list">
        {rows.map((row) => (
          <div key={row.label} className={`patient-guardrail-row ${row.tone}`}>
            <span>{row.label}</span>
            <strong>{row.value}</strong>
          </div>
        ))}
      </div>
    </ChartSection>
  );
}

function AssessmentReader({ assessment, title = "Assessment answers", subtitle = "All submitted intake answers in readable clinical language.", className = "" }) {
  const submissions = asArray(assessment?.submissions);
  const basic = assessment?.basic || {};
  const basicPairs = [
    { label: "Body shape", value: humanizeAnswerValue(basic.body_shape) },
    { label: "Activity", value: humanizeAnswerValue(basic.activity_level) },
    { label: "Pregnancy", value: humanizeAnswerValue(basic.pregnancy_status) },
    { label: "Breastfeeding", value: humanizeAnswerValue(basic.breastfeeding_status) },
  ].filter((item) => item.value);

  return (
    <ChartSection title={title} subtitle={subtitle} className={`patient-assessment-section ${className}`.trim()}>
      {submissions.length ? submissions.map((submission, index) => {
        const groups = groupedAssessmentPairs(assessmentAnswerPairs(submission));
        return (
          <article className="patient-care-subsection" key={submission.id || index}>
            <div className="patient-assessment-head">
              <div>
                <strong>{assessmentKindLabel(submission.kind || submission.track_key)}</strong>
                <span>{[submission.submitted_at ? formatDateTime(submission.submitted_at) : "", submission.template_version ? `Version ${submission.template_version}` : ""].filter(Boolean).join(" · ")}</span>
              </div>
            </div>
            {groups.length ? (
              <div className="patient-assessment-groups">
                {groups.map((group) => (
                  <div className="patient-assessment-group" key={group.label}>
                    <h4>{group.label}</h4>
                    <div className="patient-assessment-grid">
                      {group.items.map((item) => (
                        <div key={item.key}>
                          <span>{item.label}</span>
                          <strong>{item.value}</strong>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyInline>No detailed answers available for this assessment.</EmptyInline>
            )}
          </article>
        );
      }) : basicPairs.length ? (
        <div className="patient-assessment-grid">
          {basicPairs.map((item) => <div key={item.label}><span>{item.label}</span><strong>{item.value}</strong></div>)}
        </div>
      ) : (
        <EmptyInline>No pre-consult assessment was submitted.</EmptyInline>
      )}
    </ChartSection>
  );
}

function RxLifecycleStrip({ steps }) {
  const ClinicalThread = window.DD_UI.ClinicalThread;
  return <ClinicalThread steps={steps} layout="horizontal" />;
}

function CompactLifecycle({ steps }) {
  const ClinicalThread = window.DD_UI.ClinicalThread;
  return <ClinicalThread steps={steps} layout="mini" />;
}

function DoctorNotesCompact({ chart, contextType, onNoteSaved }) {
  const [notes, setNotes] = useStatePC(asArray(chart?.notes));
  const [draft, setDraft] = useStatePC("");
  const [category, setCategory] = useStatePC("CLINICAL_NOTE");
  const [composing, setComposing] = useStatePC(false);
  const [saving, setSaving] = useStatePC(false);
  const [saved, setSaved] = useStatePC(false);
  const [error, setError] = useStatePC("");

  useEffectPC(() => {
    setNotes(asArray(chart?.notes));
  }, [chart?.notes]);

  useEffectPC(() => {
    setDraft("");
    setCategory("CLINICAL_NOTE");
    setComposing(false);
    setSaved(false);
    setError("");
  }, [chart?.patient?.id]);

  const save = async () => {
    const noteText = draft.trim();
    if (noteText.length < 2) {
      setError("Write a note before saving.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const data = await createDoctorNote(chart.patient.id, {
        note_text: noteText,
        note_category: category,
        context_type: contextType || "SCHEDULE",
      });
      setNotes(current => mergePatientNotes([data.note], current));
      setDraft("");
      setSaved(true);
      setComposing(false);
      onNoteSaved?.(data.note);
    } catch {
      setError("Could not save doctor note.");
    } finally {
      setSaving(false);
    }
  };


  return (
    <div className="appointment-clinical-block">
      <div className="appointment-clinical-head">
        <div>
          <span>Patient notes timeline</span>
          <strong>{notes.length ? `${notes.length} notes` : "No notes yet"}</strong>
        </div>
        <button type="button" className="btn-ghost" onClick={() => setComposing((value) => !value)}>
          {composing ? "Cancel" : "Add note"}
        </button>
      </div>
      {notes.map(latestNote => (
        <article className="appointment-note-preview" key={latestNote.note_id}>
          <div>
            <strong>{latestNote.actor?.display_name || "Clinical team"}</strong>
            <span>{noteSourceLabel(latestNote.source)} · {noteCategoryLabel(latestNote.note_category)} · {formatDateTime(latestNote.created_at)}</span>
          </div>
          <p>{latestNote.note_text}</p>
          <NoteVersions note={latestNote} />
        </article>
      ))}
      {composing ? (
        <div className="appointment-note-composer">
          <NoteCategoryPicker value={category} onChange={setCategory} compact />
          <textarea value={draft} onChange={(event) => { setDraft(event.target.value); setSaved(false); }} placeholder="Add internal clinical context..." maxLength={4000} rows={3} />
          <div>
            <span>{saving ? "Saving…" : saved ? "Saved" : draft.trim().length ? `Unsaved · ${draft.trim().length}/4000` : "Internal only"}</span>
            <button type="button" className="btn-primary" onClick={save} disabled={saving}>{saving ? "Saving…" : "Save note"}</button>
          </div>
        </div>
      ) : null}
      {error ? <div className="doctor-note-error">{error}</div> : null}
    </div>
  );
}

function AppointmentClinicalCard({
  chart,
  latestPrescription,
  appointmentId,
}) {
  const patient = chart?.patient || {};
  const clinical = chart?.clinical || {};
  const demographics = clinical.demographics || patient.demographics || patient.assessment?.basic || {};
  const medication = clinical.current_medications?.[0]?.name
    || asArray(patient.medications)[0]
    || itemLabel(latestPrescription?.items)
    || "Not recorded";
  const member = [patient.age ? `${patient.age}y` : "", patient.sex ? titleCase(patient.sex) : ""].filter(Boolean).join(" · ") || "Not recorded";
  const heightWeight = [
    demographics.height_cm ? `${demographics.height_cm} cm` : "",
    demographics.weight_kg ? `${demographics.weight_kg} kg` : "",
    demographics.bmi ? `BMI ${demographics.bmi}` : "",
  ].filter(Boolean).join(" · ");
  const prescriptionMeta = latestPrescription
    ? [formatShortDate(latestPrescription.issued_at), formatMoneyFils(latestPrescription.amount_fils)].filter(Boolean).join(" · ")
    : "";
  const timelineConsultations = asArray(chart?.timeline).filter((entry) => String(entry?.type || "").toLowerCase() === "consultation");
  const previousConsultation = timelineConsultations[1]
    || asArray(chart?.consultations).find((entry) => entry?.id !== appointmentId)
    || asArray(patient.visit_history).find((entry) => entry?.id !== appointmentId)
    || null;
  const previousTitle = previousConsultation?.title || previousConsultation?.service_name || previousConsultation?.service || "Consultation";
  const previousDate = formatShortDate(previousConsultation?.occurred_at || previousConsultation?.completed_at || previousConsultation?.scheduled_at || previousConsultation?.date);
  const previousNote = previousConsultation?.description || previousConsultation?.doctor_notes || previousConsultation?.summary || previousConsultation?.note || "";

  return (
    <section className="appointment-clinical-card">
      <dl className="schedule-clinical-facts">
        <div><dt>Member</dt><dd>{member}</dd></div>
        {heightWeight ? <div><dt>Height / weight</dt><dd>{heightWeight}</dd></div> : null}
        <div><dt>Current medication</dt><dd>{medication}</dd></div>
        {prescriptionMeta ? <div><dt>Last prescription</dt><dd>{prescriptionMeta}</dd></div> : null}
      </dl>

      {previousConsultation ? (
        <div className="schedule-previous-consultation">
          <span>Previous consultation</span>
          <p>{previousTitle}{previousDate ? <> · <em>{previousDate}</em></> : null}</p>
          {previousNote ? <small>{previousNote}</small> : null}
        </div>
      ) : null}
    </section>
  );
}

function TaskClinicalCard({
  chart,
  lifecycle,
  latestPrescription,
  deliveries,
  refills,
  patientPayload,
  onAmendPrescription,
  onNoteSaved,
}) {
  const latestDelivery = deliveries[0];
  const prescriptionItems = itemLabel(latestPrescription?.items);
  const deliveryItems = itemLabel(latestDelivery?.items);

  return (
    <section className="task-clinical-card">
      <CareSummaryStrip
        medication={chart?.clinical?.current_medications?.[0]}
        latestPrescription={latestPrescription}
        latestDelivery={latestDelivery}
        refills={refills}
      />

      <CompactLifecycle steps={lifecycle} />

      {latestPrescription ? (
        <div className="appointment-clinical-block">
          <div className="appointment-clinical-head">
            <div>
              <span>Latest prescription</span>
              <strong>{prescriptionStatusLabel(latestPrescription)}</strong>
            </div>
            {latestPrescription.can_amend ? (
              <button type="button" className="btn-ghost" onClick={() => onAmendPrescription?.(patientPayload, latestPrescription)}>Edit prescription</button>
            ) : null}
          </div>
          <div className="appointment-summary-row">
            <strong>{prescriptionItems || latestPrescription.title || "Prescription"}</strong>
            <span>{[formatMoneyFils(latestPrescription.amount_fils), formatDateTime(latestPrescription.issued_at)].filter(Boolean).join(" · ") || "Details unavailable"}</span>
          </div>
        </div>
      ) : null}

      {latestDelivery ? (
        <div className="appointment-clinical-block">
          <div className="appointment-clinical-head">
            <div>
              <span>Medication order</span>
              <strong>{medicationStatusLabel(latestDelivery)}</strong>
            </div>
          </div>
          <div className="appointment-summary-row">
            <strong>{deliveryItems || "Medication order"}</strong>
            <span>{[formatMoneyFils(latestDelivery.amount_fils), formatDate(latestDelivery.delivered_at || latestDelivery.paid_at)].filter(Boolean).join(" · ") || "No delivery date"}</span>
          </div>
        </div>
      ) : null}

      <RefillRequestSummary refills={refills} />

      <DoctorNotesCompact
        chart={chart}
        contextType="CLINICAL_INBOX"
        onNoteSaved={onNoteSaved}
      />
    </section>
  );
}

function ChatClinicalCard({
  chart,
  lifecycle,
  patient,
  clinical,
  medication,
  latestPrescription,
  deliveries,
  refills,
  careState,
  eligibilityReason,
  lastConsultAt,
  primaryAction,
  onPrimaryAction,
  onOpenPatient,
  onNoteSaved,
}) {
  const { Avatar } = window.DD_UI;
  const latestDelivery = deliveries[0];

  return (
    <section className="chat-clinical-card">
      <div className="chat-clinical-head">
        <div className="patient-emr-identity">
          <Avatar initials={patient.initials || "P"} name={patient.name || "Patient"} size="lg" />
          <div>
            <h2>{patient.name || "Patient"}</h2>
            <div className="meta">
              {[patient.phone, patient.age ? `${patient.age} years` : null, titleCase(patient.sex)].filter(Boolean).map((item, index) => (
                <React.Fragment key={`${item}-${index}`}>
                  {index > 0 && <span className="dot-sep" />}
                  <span>{item}</span>
                </React.Fragment>
              ))}
            </div>
          </div>
        </div>
        {onOpenPatient ? (
          <button type="button" className="btn-ghost" onClick={() => onOpenPatient(patient.id, patient.customer_id)}>Open chart</button>
        ) : null}
      </div>

      <div className="chat-clinical-decision">
        <div className="chat-clinical-decision-copy">
          <span>Current care state</span>
          <strong>{careState || "No doctor action needed"}</strong>
          <em>
            {lastConsultAt ? `Last consult ${lastConsultAt}` : "No completed consult found"}
            {eligibilityReason ? ` · ${eligibilityReason}` : ""}
          </em>
        </div>
        {primaryAction ? (
          <button type="button" className="btn-primary" onClick={onPrimaryAction}>{primaryAction.label}</button>
        ) : null}
      </div>

      <PrescriptionGuardrails
        safetyOnly
        clinical={clinical}
        chart={chart}
        medication={medication}
        latestPrescription={latestPrescription}
        latestDelivery={latestDelivery}
      />

      <div className="chat-clinical-facts">
        <CareSummaryStrip
          medication={medication}
          latestPrescription={latestPrescription}
          latestDelivery={latestDelivery}
          refills={refills}
        />
      </div>

      <CompactLifecycle steps={lifecycle} />

      <RefillRequestSummary refills={refills} />

      <DoctorNotesCompact
        chart={chart}
        contextType="CHAT"
        onNoteSaved={onNoteSaved}
      />
    </section>
  );
}

function ClinicalProfileModal({ chart, onClose, onSaved }) {
  const clinical = chart?.clinical || {};
  const demographics = clinical.demographics || {};
  const [draft, setDraft] = useStatePC({
    height_cm: demographics.height_cm ?? "",
    current_weight_kg: demographics.weight_kg ?? "",
    allergies_text: asArray(clinical.allergies).join("\n"),
    conditions_text: asArray(clinical.conditions).join("\n"),
    regular_medications_text: asArray(clinical.current_medications).map((item) => item.name).join("\n"),
  });
  const [saving, setSaving] = useStatePC(false);
  const [error, setError] = useStatePC("");

  const save = async () => {
    setSaving(true);
    setError("");
    try {
      const result = await updateClinicalProfile(chart.patient.id, {
        height_cm: numberOrNull(draft.height_cm),
        current_weight_kg: numberOrNull(draft.current_weight_kg),
        allergies_json: { types: multilineToList(draft.allergies_text) },
        medical_conditions_json: { selected: multilineToList(draft.conditions_text) },
        regular_medications_text: String(draft.regular_medications_text || "").trim() || null,
      });
      onSaved?.(result.patient_file);
      onClose();
    } catch (err) {
      setError(err.message || "Could not update clinical profile.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="quickwlp-dialog-backdrop clinical-profile-dialog-backdrop">
      <div className="quickwlp-dialog clinical-profile-dialog" role="dialog" aria-modal="true">
        <div className="quickwlp-dialog-head">
          <div>
            <div className="quickwlp-dialog-title">Update clinical profile</div>
            <p>Update doctor-editable facts only. Prescriptions, delivery, visits, and refills stay system generated.</p>
          </div>
          <button type="button" className="btn-ghost" onClick={onClose} disabled={saving}>Close</button>
        </div>
        <div className="clinical-profile-form">
          <label><span>Height</span><input value={draft.height_cm} onChange={(event) => setDraft((current) => ({ ...current, height_cm: event.target.value }))} placeholder="cm" /></label>
          <label><span>Weight</span><input value={draft.current_weight_kg} onChange={(event) => setDraft((current) => ({ ...current, current_weight_kg: event.target.value }))} placeholder="kg" /></label>
          <label><span>Allergies</span><textarea value={draft.allergies_text} onChange={(event) => setDraft((current) => ({ ...current, allergies_text: event.target.value }))} placeholder="One per line" /></label>
          <label><span>Conditions</span><textarea value={draft.conditions_text} onChange={(event) => setDraft((current) => ({ ...current, conditions_text: event.target.value }))} placeholder="One per line" /></label>
          <label className="clinical-profile-form-wide"><span>Current meds</span><textarea value={draft.regular_medications_text} onChange={(event) => setDraft((current) => ({ ...current, regular_medications_text: event.target.value }))} placeholder="Non-DarDoc medications or supplements" /></label>
        </div>
        {error ? <div className="quickwlp-dialog-error">{error}</div> : null}
        <div className="quickwlp-dialog-actions">
          <button type="button" className="btn-ghost" onClick={onClose} disabled={saving}>Cancel</button>
          <button type="button" className="btn-primary" onClick={save} disabled={saving}>{saving ? "Saving" : "Save profile"}</button>
        </div>
      </div>
    </div>
  );
}

function ConsultOutcomeModal({ open, appointmentId, patientName, appointmentSource, onClose, onSaved }) {
  const [outcome, setOutcome] = useStatePC("");
  const [note, setNote] = useStatePC("");
  const [followUpLocal, setFollowUpLocal] = useStatePC("");
  const [saving, setSaving] = useStatePC(false);
  const [error, setError] = useStatePC("");
  const outcomeOptions = availableConsultOutcomes(appointmentSource);

  useEffectPC(() => {
    if (!open) return;
    setOutcome("");
    setNote("");
    setFollowUpLocal("");
    setSaving(false);
    setError("");
  }, [appointmentId, open]);

  useEffectPC(() => {
    if (outcome === "PATIENT_UNDECIDED" && !followUpLocal) {
      setFollowUpLocal(defaultDubaiFollowUpValue());
    }
  }, [followUpLocal, outcome]);

  if (!open) return null;

  const save = async () => {
    if (!appointmentId) {
      setError("Consultation is missing. Refresh and try again.");
      return;
    }
    if (!outcome) {
      setError("Select the consultation outcome.");
      return;
    }
    if (!String(note || "").trim()) {
      setError("Enter a clinical note.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const payload = buildConsultOutcomePayload({ outcome, note, followUpLocal });
      const result = await recordConsultOutcome(appointmentId, payload);
      onClose?.();
      await onSaved?.(result, outcome, consultOutcomeAfterSave(outcome));
    } catch (err) {
      setError(consultOutcomeErrorMessage(err.message, err.payload));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="quickwlp-dialog-backdrop consult-outcome-backdrop">
      <div className="quickwlp-dialog consult-outcome-dialog" role="dialog" aria-modal="true" aria-labelledby="consult-outcome-title">
        <div className="quickwlp-dialog-head">
          <div>
            <div id="consult-outcome-title" className="quickwlp-dialog-title">Record consultation outcome</div>
            <p>{patientName ? `Close the clinical decision for ${patientName}. Each option states its consequence.` : "Close the clinical decision for this consultation. Each option states its consequence."}</p>
          </div>
        </div>

        <div className="consult-outcome-options">
          {outcomeOptions.map((option) => (
            <button
              type="button"
              key={option.value}
              className={`consult-outcome-option${outcome === option.value ? " selected" : ""}`}
              onClick={() => setOutcome(option.value)}
              disabled={saving}
            >
              <strong>{option.label}</strong>
              <span>{option.detail}</span>
            </button>
          ))}
        </div>

        {outcome === "PATIENT_UNDECIDED" ? (
          <ConsultFollowUpPicker value={followUpLocal} onChange={setFollowUpLocal} disabled={saving} />
        ) : null}

        <label className="consult-outcome-note">
          <span>Internal note (required)</span>
          <textarea
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Clinical context for this outcome"
            rows={2}
            maxLength={1000}
            required
            disabled={saving}
          />
        </label>

        {error ? <div className="quickwlp-dialog-error">{error}</div> : null}
        <div className="quickwlp-dialog-actions">
          <button type="button" className="btn-ghost" onClick={onClose} disabled={saving}>Cancel</button>
          <button type="button" className="btn-primary" onClick={save} disabled={saving || !outcome || !String(note || "").trim()}>{saving ? "Saving" : "Save outcome"}</button>
        </div>
      </div>
    </div>
  );
}

function DoctorNotes({ chart, contextType, onNoteSaved }) {
  const [notes, setNotes] = useStatePC(asArray(chart?.notes));
  const [draft, setDraft] = useStatePC("");
  const [category, setCategory] = useStatePC("CLINICAL_NOTE");
  const [saving, setSaving] = useStatePC(false);
  const [saved, setSaved] = useStatePC(false);
  const [error, setError] = useStatePC("");
  const categories = contextType === "PATIENT_HUB" ? PATIENT_HUB_NOTE_CATEGORIES : NOTE_CATEGORIES;

  useEffectPC(() => {
    setNotes(asArray(chart?.notes));
  }, [chart?.notes]);

  useEffectPC(() => {
    setDraft("");
    setCategory("CLINICAL_NOTE");
    setSaved(false);
  }, [chart?.patient?.id]);

  const save = async () => {
    const noteText = draft.trim();
    if (noteText.length < 2) {
      setError("Write a note before saving.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const data = await createDoctorNote(chart.patient.id, {
        note_text: noteText,
        note_category: category,
        context_type: contextType || "PATIENT_CHART",
      });
      setNotes(current => mergePatientNotes([data.note], current));
      setDraft("");
      setSaved(true);
      onNoteSaved?.(data.note);
    } catch {
      setError("Could not save doctor note.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <ChartSection title="Patient notes timeline" subtitle="Clinical, consultation and Ops notes, newest first." className="doctor-notes-section">
      <div className="doctor-note-composer">
        <NoteCategoryPicker value={category} onChange={setCategory} categories={categories} />
        <textarea value={draft} onChange={(event) => { setDraft(event.target.value); setSaved(false); }} placeholder="Add a concise internal note..." maxLength={4000} rows={3} />
        <div className="doctor-note-composer-foot">
          <span>{saving ? "Saving…" : saved ? "Saved" : draft.trim().length ? `Unsaved · ${draft.trim().length}/4000` : "Internal only"}</span>
          <button type="button" className="btn-primary" onClick={save} disabled={saving}>{saving ? "Saving…" : "Save note"}</button>
        </div>
      </div>
      {error ? <div className="doctor-note-error">{error}</div> : null}
      {notes.length ? (
        <div className="doctor-note-list">
          {notes.map((note) => (
            <article className="doctor-note-card" key={note.note_id}>
              <div className="doctor-note-meta">
                <strong>{note.actor?.display_name || "Clinical team"}</strong>
                <span>{noteSourceLabel(note.source)} · {noteCategoryLabel(note.note_category)} · {actorRoleLabel(note.actor?.actor_type)} · {formatDateTime(note.created_at)}</span>
              </div>
              <p>{note.note_text}</p><NoteVersions note={note} />
            </article>
          ))}
        </div>
      ) : (
        <EmptyInline>No doctor notes yet.</EmptyInline>
      )}
    </ChartSection>
  );
}

function Timeline({ events }) {
  const list = asArray(events);
  if (!list.length) return <EmptyInline>No clinical timeline yet.</EmptyInline>;
  return (
    <div className="patient-care-timeline">
      {list.map((event, index) => (
        <div className="patient-care-event" key={`${event.type}-${event.occurred_at}-${index}`}>
          <div className="patient-care-event-type">{titleCase(event.type)}</div>
          <div className="patient-care-event-body">
            <strong>{event.title || titleCase(event.type)}</strong>
            {event.description ? <span>{event.description}</span> : null}
          </div>
          <time>{formatDate(event.occurred_at)}</time>
        </div>
      ))}
    </div>
  );
}

function ClinicalActionTrail({ events }) {
  const list = asArray(events).slice(0, 8);
  return (
    <ChartSection title="Clinical action trail" subtitle="Who changed what, and when." className="clinical-action-trail">
      {list.length ? (
        <div className="clinical-action-list">
          {list.map((event, index) => {
            const actor = event.actor || {};
            const actionType = event.action_type || event.type;
            return (
              <article className="clinical-action-row" key={event.event_id || event.id || `${actionType}-${event.created_at}-${index}`}>
                <div className={`clinical-action-chip clinical-action-chip-${clinicalActionTone(actionType)}`}>
                  {clinicalActionLabel(actionType)}
                </div>
                <div className="clinical-action-copy">
                  <strong>{actor.display_name || event.actor_name || "Clinical team"}</strong>
                  <span>{[actorRoleLabel(actor.actor_type || actor.role), clinicalActionContext(event)].filter(Boolean).join(" · ")}</span>
                </div>
                <time>{formatDateTime(event.created_at || event.occurred_at)}</time>
              </article>
            );
          })}
        </div>
      ) : (
        <EmptyInline>No clinical actions recorded yet.</EmptyInline>
      )}
    </ChartSection>
  );
}

function HubPatientChart({
  onNoteSaved,
  chart,
  lifecycle,
  medication,
  latestPrescription,
  deliveries,
  refills,
  patientPayload,
  onAmendPrescription,
}) {
  const { Avatar, ClinicalContextBanner } = window.DD_UI;
  const patient = chart.patient || {};
  const clinical = chart.clinical || {};
  const consultations = asArray(chart.consultations);
  const latestDelivery = deliveries[0];
  const nextAction = asArray(chart.next_actions)[0];
  const careState = currentCareState({ chart, nextAction, medication, latestPrescription, latestDelivery });
  const consultation = asArray(chart.consultations)[0];
  const paymentKey = lifecycleKey(chart?.lifecycle?.payment);
  const fulfillmentKey = lifecycleKey(chart?.lifecycle?.fulfillment);
  const refill = refills[0];
  const prescriptionStatus = String(latestPrescription?.status || "").toUpperCase();
  const needsOutcome = isRecordOutcomeAction(nextAction);
  const hubLifecycle = lifecycle.map((step, index) => {
    if (index === 0) {
      return {
        ...step,
        label: "Consult",
        meta: consultation ? formatShortDate(consultation.completed_at || consultation.scheduled_at) || step.meta : "None",
      };
    }
    if (index === 1) {
      return {
        ...step,
        meta: consultationStatus(consultation) === "completed" ? "Recorded" : step.meta,
        state: needsOutcome ? "current" : consultation ? "done" : "pending",
      };
    }
    if (index === 2) {
      return {
        ...step,
        meta: latestPrescription ? prescriptionStatusLabel(latestPrescription) : "Not issued",
        state: latestPrescription ? (prescriptionStatus === "PUBLISHED" ? "current" : "done") : "pending",
      };
    }
    if (index === 3) {
      return {
        ...step,
        meta: lifecyclePaymentLabel(chart, latestPrescription, latestDelivery),
        state: paymentKey === "PAID" ? "done" : paymentKey === "UNPAID" ? "current" : step.state,
      };
    }
    if (index === 4) {
      return {
        ...step,
        meta: lifecycleFulfillmentLabel(chart, latestDelivery),
        state: fulfillmentKey === "DELIVERED" ? "done" : fulfillmentKey === "PAID_AWAITING_DELIVERY" ? "current" : step.state,
      };
    }
    if (index === 5) {
      return {
        ...step,
        meta: refill ? "Review due" : "Not due",
        state: refill ? "current" : "pending",
      };
    }
    return step;
  });

  return (
    <article className="hub-patient-chart">
      <header className="hub-patient-chart-head">
        <div className="patient-emr-identity">
          <Avatar initials={patient.initials || "P"} name={patient.name || "Patient"} size="lg" />
          <div>
            <h2>{patient.name || "Patient"}</h2>
            <div className="meta">
              {[
                patient.phone,
                patient.email,
                patient.age ? `${patient.age}y` : null,
                titleCase(patient.sex),
                patient.address || patient.address_line || patient.formatted_address,
              ].filter(Boolean).join(" · ")}
            </div>
          </div>
        </div>
      </header>

      <div className="hub-care-state-strip" aria-label="Current care state">
        <ChartFact label="Current care state" value={careState} />
        <ChartFact label="Medication" value={medication?.name || itemLabel(latestPrescription?.items) || "Not listed"} />
        <ChartFact label="Payment" value={lifecyclePaymentLabel(chart, latestPrescription, latestDelivery)} />
        <ChartFact label="Delivery" value={lifecycleFulfillmentLabel(chart, latestDelivery)} />
      </div>

      <ClinicalContextBanner allergies={clinical.allergies} conditions={clinical.conditions} label="Safety" />

      <AssessmentReader
        assessment={clinical.assessment}
        title="Pre-consult assessment"
        subtitle="Answers submitted by the patient before the consultation."
        className="hub-patient-assessment"
      />

      <section className="hub-chart-thread">
        <div className="hub-chart-section-label">Clinical thread</div>
        <RxLifecycleStrip steps={hubLifecycle} />
      </section>

      <div className="hub-chart-columns">
        <section className="hub-chart-column">
          <div className="hub-chart-section-label">Current medication</div>
          {asArray(clinical.current_medications).length ? (
            <div className="hub-chart-flat-list">
              {clinical.current_medications.map((item, index) => (
                <div className="hub-chart-flat-row" key={`${item.name}-${index}`}>
                  <div><BHealthPhoto item={item} /><strong>{item.name}</strong><span>{item.schedule || "Current medication"}</span></div>
                  {item.since ? <time>Since {formatDate(item.since)}</time> : null}
                </div>
              ))}
            </div>
          ) : <EmptyInline>No active medication recorded.</EmptyInline>}

          {latestPrescription ? (
            <div className="hub-chart-latest-prescription">
              <span>Latest prescription</span>
              <div>
                <PrescriptionTitle prescription={latestPrescription} />
                <em>{[prescriptionStatusLabel(latestPrescription), formatMoneyFils(latestPrescription.amount_fils), formatShortDate(latestPrescription.issued_at)].filter(Boolean).join(" · ")}</em>
              </div>
              {latestPrescription.can_amend ? <button type="button" onClick={() => onAmendPrescription?.(patientPayload, latestPrescription)}>Edit prescription</button> : null}
            </div>
          ) : null}
        </section>

        <section className="hub-chart-column hub-chart-notes">
          <DoctorNotes chart={chart} contextType="PATIENT_HUB" onNoteSaved={onNoteSaved} />
        </section>
      </div>

      <details className="hub-chart-history">
        <summary>Show visit history ({consultations.length})</summary>
        <div className="hub-chart-flat-list">
          {consultations.length ? consultations.map((consultation, index) => (
            <div className="hub-chart-flat-row" key={consultation.id || index}>
              <div>
                <strong>{consultation.service_name || consultation.title || "Consultation"}</strong>
                <span>{titleCase(consultation.status || "Completed")}</span>
              </div>
              <time>{formatDateTime(consultation.completed_at || consultation.scheduled_start_at || consultation.date)}</time>
            </div>
          )) : <EmptyInline>No visit history recorded.</EmptyInline>}
        </div>
      </details>
    </article>
  );
}

function PatientChart({
  patientId,
  initialChart,
  mode = "full",
  focus = "overview",
  context,
  onMessage,
  onPrescribe,
  onAmendPrescription,
  onOpenPatient,
  onChartLoaded,
}) {
  const { I, Avatar } = window.DD_UI;
  const [chart, setChart] = useStatePC(initialChart || null);
  const [loading, setLoading] = useStatePC(Boolean(patientId) && !initialChart);
  const [error, setError] = useStatePC("");
  const [editingProfile, setEditingProfile] = useStatePC(false);
  const [outcomeTarget, setOutcomeTarget] = useStatePC(null);
  const compact = mode === "compact";
  const appointmentMode = mode === "appointment";
  const taskMode = mode === "task";
  const hubMode = mode === "hub";
  const focusedMode = compact || appointmentMode || taskMode || hubMode;

  useEffectPC(() => {
    setChart(initialChart || null);
  }, [initialChart?.patient?.id]);

  useEffectPC(() => {
    if (!patientId) return undefined;
    if (initialChart?.patient?.id === patientId) return undefined;
    let cancelled = false;
    setLoading(true);
    setError("");
    fetchPatientChart(patientId)
      .then((data) => {
        if (cancelled) return;
        setChart(data);
        onChartLoaded?.(data);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || "Could not load patient chart.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [patientId, initialChart?.patient?.id]);

  const lifecycle = useMemoPC(() => buildLifecycle(chart, context), [chart, context]);
  const patient = chart?.patient || {};
  const clinical = chart?.clinical || {};
  const demographics = clinical.demographics || {};
  const prescriptions = asArray(chart?.prescriptions);
  const deliveries = asArray(chart?.medication_delivery);
  const refills = asArray(chart?.refills);
  const consultations = asArray(chart?.consultations);
  const latestPrescription = prescriptions[0];
  const amendablePrescription = prescriptions.find((prescription) => prescription.can_amend === true);
  const nextAction = asArray(chart?.next_actions)[0];
  const medication = clinical.current_medications?.[0];
  const patientPayload = chartPatientActionPayload(chart);
  const trackKey = context?.prescribable?.trackKey || context?.prescribable?.track_key || latestPrescription?.track_key || primaryTrack(chart);
  const showTreatmentSection = !focusedMode || Boolean(clinical.current_medications?.length || prescriptions.length);
  const showDeliverySection = !focusedMode || deliveries.length > 0;
  const sourceLabel = chartSourceLabel(chart, context);
  const quickConsultChart = isQuickConsultChart(chart, context);
  const recordOutcomeAction = isRecordOutcomeAction(nextAction) ? nextAction : null;
  const recordOutcomeAppointmentId = contextAppointmentId(context, chart);
  const saveNoteLocally = (note) => setChart((current) => current?.patient?.id === note.patient_id ? ({ ...current, notes: mergePatientNotes([note], asArray(current?.notes)) }) : current);
  const refreshChart = () => {
    if (!chart?.patient?.id) return Promise.resolve();
    return fetchPatientChart(chart.patient.id, true)
      .then((data) => {
        setChart(current => current?.patient?.id === data.patient?.id ? { ...data, notes: mergePatientNotes(data.notes, current.notes) } : current);
        onChartLoaded?.(data);
      })
      .catch(() => undefined);
  };
  const startPrescription = () => {
    setOutcomeTarget(null);
    onPrescribe?.({
      patientId: patient.id,
      customerId: patient.customer_id,
      trackKey,
      mode: "issue",
      consultationId: recordOutcomeAppointmentId,
      consultationSource: quickConsultChart ? "QUICKWLP" : "RX",
      chart,
    });
  };
  const saveNoteAndRefreshChart = (note) => {
    saveNoteLocally(note);
    refreshChart();
  };

  if (!patientId && !chart) return <div className="empty-state">Select a patient chart.</div>;
  if (loading && !chart) return <div className="empty-state">Loading patient chart...</div>;
  if (error && !chart) return <div className="api-state patient-api-state">{error}</div>;
  if (!chart) return <div className="empty-state">Patient chart unavailable.</div>;

  const prescriptionAction = prescriptionActionForChart({ chart, medication });

  if (hubMode) {
    return (
      <HubPatientChart
        chart={chart}
        lifecycle={lifecycle}
        medication={medication}
        latestPrescription={latestPrescription}
        deliveries={deliveries}
        refills={refills}
        patientPayload={patientPayload}
        onAmendPrescription={onAmendPrescription}
        onNoteSaved={saveNoteAndRefreshChart}
      />
    );
  }

  if (appointmentMode) {
    return (
      <div className={`patient-chart-unified patient-chart-${mode} focus-${focus}`}>
        <AppointmentClinicalCard
          chart={chart}
          latestPrescription={latestPrescription}
          appointmentId={context?.appointment?.id}
        />
        <DoctorNotes chart={chart} contextType="SCHEDULE" onNoteSaved={saveNoteAndRefreshChart} />
      </div>
    );
  }

  if (taskMode) {
    return (
      <div className={`patient-chart-unified patient-chart-${mode} focus-${focus}`}>
        <TaskClinicalCard
          onNoteSaved={saveNoteAndRefreshChart}
          chart={chart}
          lifecycle={lifecycle}
          latestPrescription={latestPrescription}
          deliveries={deliveries}
          refills={refills}
        patientPayload={patientPayload}
        onAmendPrescription={onAmendPrescription}
      />
      </div>
    );
  }

  if (compact) {
    const chatPrimaryAction = recordOutcomeAction
      ? { kind: "outcome", label: "Record outcome" }
      : prescriptionAction?.mode === "reissue"
        ? { kind: "amend", label: prescriptionAction.label, prescription: prescriptionAction.prescription }
        : prescriptionAction
          ? { kind: "prescribe", label: prescriptionAction.label, mode: prescriptionAction.mode }
          : null;
    const chatCareState = currentCareState({
      chart,
      context,
      nextAction,
      medication,
      latestPrescription,
      latestDelivery: deliveries[0],
    });
    const runChatPrimaryAction = () => {
      if (!chatPrimaryAction) return;
      if (chatPrimaryAction.kind === "outcome") {
        setOutcomeTarget({ appointmentId: recordOutcomeAppointmentId, patientName: patient.name });
        return;
      }
      if (chatPrimaryAction.kind === "amend") {
        onAmendPrescription?.(patientPayload, chatPrimaryAction.prescription);
        return;
      }
      onPrescribe?.({ patientId: patient.id, customerId: patient.customer_id, trackKey, mode: chatPrimaryAction.mode, chart });
    };
    return (
      <div className={`patient-chart-unified patient-chart-${mode} focus-${focus}`}>
        <ChatClinicalCard
          chart={chart}
          lifecycle={lifecycle}
          patient={patient}
          clinical={clinical}
          medication={medication}
          latestPrescription={latestPrescription}
          deliveries={deliveries}
          refills={refills}
          careState={chatCareState}
          eligibilityReason={context?.eligibilityReason}
          lastConsultAt={context?.lastConsultAt}
          primaryAction={chatPrimaryAction}
          onPrimaryAction={runChatPrimaryAction}
          onOpenPatient={onOpenPatient}
          onNoteSaved={saveNoteLocally}
        />
        <ConsultOutcomeModal
          open={Boolean(outcomeTarget)}
          appointmentId={outcomeTarget?.appointmentId || ""}
          patientName={outcomeTarget?.patientName || patient.name}
          appointmentSource={quickConsultChart ? "quickwlp" : "rx"}
          onClose={() => setOutcomeTarget(null)}
          onSaved={async (_result, _outcome, nextAction) => {
            if (nextAction === "PRESCRIBE" && onPrescribe) {
              startPrescription();
              return;
            }
            await refreshChart();
          }}
        />
      </div>
    );
  }

  return (
    <>
      <div className={`patient-chart-unified patient-chart-${mode} focus-${focus}`}>
        {!appointmentMode && (
        <div className="patient-emr-head">
          <div className="patient-emr-identity">
            <Avatar initials={patient.initials || "P"} name={patient.name || "Patient"} size={compact ? "lg" : "xl"} />
            <div>
              <h2>{patient.name || "Patient"}</h2>
              <div className="meta">
                {[patient.phone, patient.email, patient.age ? `${patient.age} years` : null, titleCase(patient.sex), sourceLabel, chart.program?.membership_label, context?.label].filter(Boolean).map((item, index) => (
                  <React.Fragment key={`${item}-${index}`}>
                    {index > 0 && <span className="dot-sep" />}
                    <span>{item}</span>
                  </React.Fragment>
                ))}
              </div>
            </div>
          </div>
          {!compact && (
            <div className="patient-emr-actions">
              {onMessage ? <button className="btn-ghost" disabled={chart?.program?.chat?.available !== true} title={chart?.program?.chat?.unavailable_message || undefined} onClick={() => onMessage(patient.id, patient.customer_id)}>{I.message}<span>Message</span></button> : null}
              {onOpenPatient && mode !== "full" ? <button className="btn-ghost" onClick={() => onOpenPatient(patient.id, patient.customer_id)}>Open full chart</button> : null}
              {recordOutcomeAction ? (
                <button className="btn-primary" onClick={() => setOutcomeTarget({ appointmentId: recordOutcomeAppointmentId, patientName: patient.name })}>{I.check}<span>Record outcome</span></button>
              ) : null}
              {amendablePrescription && onAmendPrescription ? (
                <button className="btn-ghost" onClick={() => onAmendPrescription(patientPayload, amendablePrescription)}>{I.pill}<span>Re-issue prescription</span></button>
              ) : null}
              {onPrescribe && prescriptionAction ? (
                <button className="btn-primary" onClick={() => onPrescribe({ patientId: patient.id, customerId: patient.customer_id, trackKey, mode: prescriptionAction.mode, chart })}>{I.pill}<span>{prescriptionAction.label}</span></button>
              ) : null}
            </div>
          )}
        </div>
        )}

        {chart?.program?.chat?.available === false && !focusedMode ? (
          <div className="patient-emr-access-note">
            {chart.program.chat.unavailable_message || "Chat is not available for this patient."}
          </div>
        ) : null}

        {!focusedMode && (
          <CareStatePanel
            chart={chart}
            context={context}
            nextAction={nextAction}
            medication={medication}
            latestPrescription={latestPrescription}
            latestDelivery={deliveries[0]}
          />
        )}

        {!focusedMode && focus !== "patient-hub" && (
          <CareSummaryStrip
            medication={medication}
            latestPrescription={latestPrescription}
            latestDelivery={deliveries[0]}
            refills={refills}
          />
        )}

        {!appointmentMode && context?.appointment ? (
          <ChartSection title="Appointment context" subtitle="Selected visit in relation to the full patient chart.">
            <div className="patient-profile-facts patient-chart-context-grid">
              <ChartFact label="Slot" value={`${context.appointment.time || ""}${context.appointment.duration ? ` · ${context.appointment.duration} min` : ""}`} />
              <ChartFact label="Service" value={context.appointment.service || context.appointment.service_name} />
              <ChartFact label="Status" value={titleCase(context.appointment.status)} />
              <ChartFact label="Source" value={context.appointment.source === "quickwlp" ? "Quick WLP" : "Lifestyle Rx"} />
            </div>
          </ChartSection>
        ) : null}

        {context?.task ? (
          <ChartSection title="Inbox context" subtitle="Why this patient is currently in the clinical queue.">
            <div className="patient-profile-facts patient-chart-context-grid">
              <ChartFact label="Task" value={context.task.summary || context.task.title} />
              <ChartFact label="Queue" value={titleCase(context.task.category)} />
              <ChartFact label="When" value={formatDateTime(context.task.occurredAt)} />
              <ChartFact label="Source" value={titleCase(context.task.source)} />
            </div>
          </ChartSection>
        ) : null}

        <LabResultHandoffs reports={chart.lab_result_handoffs} />
        <PatientTreatmentGuides
          patientId={chart.patient?.id || patientId}
          guides={chart.treatment_guides}
          onUpdated={refreshChart}
        />
        <LabRequestsSummary requests={chart.lab_requests} />

        <ChartSection title="Prescription lifecycle" subtitle={focusedMode ? "" : "Consult, prescription, payment, delivery, and refill state in one place."} className="patient-lifecycle-section">
          <RxLifecycleStrip steps={lifecycle} />
        </ChartSection>

        <RefillRequestSummary refills={refills} />

        <div className={compact || appointmentMode || taskMode ? "patient-chart-single" : "patient-emr-grid"}>
          <div className="patient-emr-main">
            <DoctorNotes chart={chart} contextType={compact ? "CHAT" : appointmentMode ? "SCHEDULE" : taskMode ? "CLINICAL_INBOX" : "PATIENT_HUB"} onNoteSaved={focusedMode ? saveNoteLocally : saveNoteAndRefreshChart} />

            {!focusedMode ? <ClinicalActionTrail events={chart.action_events} /> : null}

            {showTreatmentSection ? (
            <ChartSection title={focusedMode ? "Treatment and prescribing" : "Prescriptions"} subtitle={focusedMode ? "" : "Issued, unpaid, re-issued, and historical prescriptions."}>
              {focusedMode && clinical.current_medications?.length ? (
                  <div className="patient-medication-list">
                    {clinical.current_medications.map((item, index) => (
                      <div key={`${item.name}-${index}`} className="patient-medication-row">
                        <div>
                          <BHealthPhoto item={item} />
                          <strong>{item.name}</strong>
                          {item.schedule ? <p>{item.schedule}</p> : null}
                        </div>
                        {item.since ? <span>Since {formatDate(item.since)}</span> : null}
                      </div>
                    ))}
                  </div>
                ) : null}

              {prescriptions.length ? (
                <div className={focusedMode ? "patient-care-subsection" : ""}>
                  {focusedMode ? <h4>Latest prescription</h4> : null}
                  {onPrescribe && <button type="button" className="btn-ghost" onClick={() => onPrescribe({patientId: patient.id, customerId: patient.customer_id, trackKey, mode: "direct", consultationId: null, chart})}>New prescription / add items</button>}
                  <p>Prescriptions can be corrected until dispatch. Every earlier version stays in this file.</p>
                  <div className="patient-medication-list">
                    {prescriptions.map((prescription) => (
                      <div key={prescription.id} className="patient-medication-row">
                        <div>
                          <PrescriptionTitle prescription={prescription} />
                          <p>{[prescriptionStatusLabel(prescription), prescription.rx_number, formatMoneyFils(prescription.amount_fils), prescription.issued_at ? `Issued ${formatDateTime(prescription.issued_at)}` : ""].filter(Boolean).join(" · ")}</p>
                          {prescription.amendment_blocked_reason === "prescription_dispatched" ? <p>Dispatched · editing locked</p> : null}
                          {prescription.withdrawal?.reason ? <p>Withdrawn: {prescription.withdrawal.reason}</p> : null}
                        </div>
                        {prescription.pdf_url ? <PrescriptionPdfButton prescription={prescription} doctorId={patientPayload.doctor_id} /> : null}
                        {prescription.can_amend ? <button type="button" onClick={() => onAmendPrescription?.(patientPayload, prescription)}>Edit prescription</button> : null}
                        {prescription.can_withdraw ? <WithdrawPrescriptionButton prescription={prescription} onWithdrawn={refreshChart} /> : null}
                      </div>
                    ))}
                  </div>
                </div>
              ) : !focusedMode ? <EmptyInline>No prescriptions recorded yet.</EmptyInline> : null}
            </ChartSection>
            ) : null}

            {showDeliverySection ? (
            <ChartSection title={focusedMode ? "Medication and delivery" : "Medication orders"} subtitle={focusedMode ? "" : "Paid medication orders and delivery outcomes."}>
              {deliveries.length ? (
                <div className="patient-delivery-history">
                  {deliveries.slice(0, focusedMode ? 1 : 6).map((delivery) => (
                    <div className="patient-delivery-row" key={delivery.order_id}>
                      <div><strong>{itemLabel(delivery.items) || "Medication order"}</strong><span>{delivery.order_id}</span></div>
                      <div><strong>{medicationStatusLabel(delivery)}</strong><span>{formatMoneyFils(delivery.amount_fils)}</span></div>
                      <div><strong>{formatDate(delivery.delivered_at || delivery.paid_at) || "Not available"}</strong><span>{delivery.delivered_at ? "Delivered" : "Paid"}</span></div>
                    </div>
                  ))}
                </div>
              ) : !focusedMode ? <EmptyInline>No paid medication orders yet.</EmptyInline> : null}
            </ChartSection>
            ) : null}

            {!focusedMode && (
              <>
                <AssessmentReader assessment={clinical.assessment} />

                <ChartSection title="Patient timeline" subtitle="Consultations, prescriptions, deliveries, refills, assessments, and notes in one chronological chain.">
                  <Timeline events={chart.timeline} />
                </ChartSection>
              </>
            )}
          </div>

          {!compact && !appointmentMode && !taskMode ? (
            <aside className="patient-emr-rail">
              <PrescriptionGuardrails
                clinical={clinical}
                chart={chart}
                medication={medication}
                latestPrescription={latestPrescription}
                latestDelivery={deliveries[0]}
              />

              <PatientDemographics key={patient.id} patientId={patient.id} onSaved={refreshChart} />
              <ChartSection title="Clinical profile" subtitle="Vitals and patient details." action={<button type="button" onClick={() => setEditingProfile(true)}>Update</button>} className="patient-chart-overview">
                <div className="patient-profile-facts">
                  <ChartFact label="Track" value={trackLabel(trackKey)} />
                  <ChartFact label="Height / weight" value={[demographics.height_cm ? `${demographics.height_cm} cm` : null, demographics.weight_kg ? `${demographics.weight_kg} kg` : null].filter(Boolean).join(" · ") || "Not provided"} />
                  <ChartFact label="BMI" value={demographics.bmi || "Not provided"} />
                  <ChartFact label="Address" value={patient.address || "Not provided"} />
                </div>
              </ChartSection>
            </aside>
          ) : null}
        </div>
      </div>

      {editingProfile ? (
        <ClinicalProfileModal
          chart={chart}
          onClose={() => setEditingProfile(false)}
          onSaved={refreshChart}
        />
      ) : null}
      <ConsultOutcomeModal
        open={Boolean(outcomeTarget)}
        appointmentId={outcomeTarget?.appointmentId || ""}
        patientName={outcomeTarget?.patientName || patient.name}
        appointmentSource={quickConsultChart ? "quickwlp" : "rx"}
        onClose={() => setOutcomeTarget(null)}
        onSaved={async (_result, _outcome, nextAction) => {
          if (nextAction === "PRESCRIBE" && onPrescribe) {
            startPrescription();
            return;
          }
          await refreshChart();
        }}
      />
    </>
  );
}

window.DD_PatientChart = PatientChart;
window.DD_ConsultOutcomeModal = ConsultOutcomeModal;
