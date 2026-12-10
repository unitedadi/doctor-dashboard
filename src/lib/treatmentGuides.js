import { authFetch, fetchJson } from "./authFetch.js";

export const MAX_TREATMENT_GUIDE_BYTES = 15 * 1024 * 1024;

export function formatFileSize(bytes) {
  const n = Number(bytes || 0);
  if (!Number.isFinite(n) || n <= 0) return "0 KB";
  if (n >= 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(n / 1024))} KB`;
}

export function validateTreatmentGuideFile(file) {
  if (!file) return { ok: false, error: "Choose a PDF file to upload." };
  const name = String(file.name || "").trim();
  const type = String(file.type || "").toLowerCase();
  const isPdf = type === "application/pdf" || name.toLowerCase().endsWith(".pdf");
  if (!isPdf) {
    return { ok: false, error: `${name || "Selected file"} is not a PDF file.` };
  }
  const size = Number(file.size ?? 0);
  if (!Number.isFinite(size) || size <= 0) {
    return { ok: false, error: `${name || "Selected file"} is empty.` };
  }
  if (size > MAX_TREATMENT_GUIDE_BYTES) {
    return { ok: false, error: `${name || "Selected file"} exceeds the 15 MB PDF limit.` };
  }
  return { ok: true };
}

export function buildTreatmentGuidesListUrl({ apiBase, doctorId, patientId = "", scope = "library", query = "" }) {
  const params = new URLSearchParams();
  if (doctorId) params.set("doctor_id", doctorId);
  if (!patientId && scope) params.set("scope", scope);
  if (query && query.trim()) params.set("q", query.trim());
  const basePath = patientId
    ? `${apiBase}/doctor/patients/${encodeURIComponent(patientId)}/treatment-guides`
    : `${apiBase}/doctor/treatment-guides`;
  const qs = params.toString();
  return qs ? `${basePath}?${qs}` : basePath;
}

export function buildTreatmentGuideUploadUrl({
  apiBase,
  doctorId,
  patientId = "",
  filename = "",
  title = "",
  medicationName = "",
  notes = "",
}) {
  const params = new URLSearchParams();
  if (doctorId) params.set("doctor_id", doctorId);
  if (filename && filename.trim()) params.set("filename", filename.trim());
  if (title && title.trim()) params.set("title", title.trim());
  if (medicationName && medicationName.trim()) params.set("medication_name", medicationName.trim());
  if (notes && notes.trim()) params.set("notes", notes.trim());
  const basePath = patientId
    ? `${apiBase}/doctor/patients/${encodeURIComponent(patientId)}/treatment-guides`
    : `${apiBase}/doctor/treatment-guides`;
  const qs = params.toString();
  return qs ? `${basePath}?${qs}` : basePath;
}

export async function listTreatmentGuides({ apiBase, doctorId, patientId = "", scope = "library", query = "" }, fetchImpl = fetchJson) {
  const url = buildTreatmentGuidesListUrl({ apiBase, doctorId, patientId, scope, query });
  const data = await fetchImpl(url);
  return Array.isArray(data?.treatment_guides) ? data.treatment_guides : [];
}

export async function uploadTreatmentGuideFile(
  { apiBase, doctorId, patientId = "", file, title = "", medicationName = "", notes = "" },
  fetchImpl = authFetch,
) {
  const validation = validateTreatmentGuideFile(file);
  if (!validation.ok) {
    throw new Error(validation.error);
  }
  const url = buildTreatmentGuideUploadUrl({
    apiBase,
    doctorId,
    patientId,
    filename: file.name || "treatment-guide.pdf",
    title,
    medicationName,
    notes,
  });
  const response = await fetchImpl(url, {
    method: "POST",
    headers: { "Content-Type": "application/pdf" },
    body: file,
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const code = payload?.error || `upload_failed_${response.status}`;
    if (code === "treatment_guide_too_large") throw new Error(`${file.name}: exceeds 15 MB limit.`);
    if (code === "invalid_pdf_file") throw new Error(`${file.name}: invalid PDF file.`);
    throw new Error(payload?.detail || code);
  }
  return payload.treatment_guide;
}

export async function uploadTreatmentGuideBatch(
  { apiBase, doctorId, patientId = "", files, medicationName = "", notes = "", onProgress },
  fetchImpl = authFetch,
) {
  const list = Array.from(files || []);
  const uploaded = [];
  const failed = [];

  for (let index = 0; index < list.length; index += 1) {
    const file = list[index];
    onProgress?.({ current: index + 1, total: list.length, filename: file?.name || "PDF" });
    try {
      const guide = await uploadTreatmentGuideFile(
        {
          apiBase,
          doctorId,
          patientId,
          file,
          title: list.length === 1 ? "" : "",
          medicationName,
          notes,
        },
        fetchImpl,
      );
      uploaded.push(guide);
    } catch (error) {
      failed.push({
        filename: file?.name || `File ${index + 1}`,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  return { uploaded, failed };
}

export async function downloadTreatmentGuidePdf({ apiBase, pdfUrl, filename = "treatment-guide.pdf" }, fetchImpl = authFetch) {
  if (!pdfUrl) return;
  const fullUrl = pdfUrl.startsWith("http") ? pdfUrl : `${apiBase}${pdfUrl}`;
  const response = await fetchImpl(fullUrl);
  if (!response.ok) throw new Error("Could not download the treatment guide PDF.");
  const blob = await response.blob();
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = filename || "treatment-guide.pdf";
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 30000);
}

export async function archiveTreatmentGuide({ apiBase, doctorId, patientId = "", guideId }, fetchImpl = fetchJson) {
  const params = new URLSearchParams();
  if (doctorId) params.set("doctor_id", doctorId);
  const basePath = patientId
    ? `${apiBase}/doctor/patients/${encodeURIComponent(patientId)}/treatment-guides/${encodeURIComponent(String(guideId))}`
    : `${apiBase}/doctor/treatment-guides/${encodeURIComponent(String(guideId))}`;
  const qs = params.toString();
  return fetchImpl(qs ? `${basePath}?${qs}` : basePath, { method: "DELETE" });
}
