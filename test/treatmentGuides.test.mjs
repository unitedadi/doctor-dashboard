import assert from "node:assert/strict";
import test from "node:test";
import {
  MAX_TREATMENT_GUIDE_BYTES,
  buildTreatmentGuideUploadUrl,
  buildTreatmentGuidesListUrl,
  formatFileSize,
  uploadTreatmentGuideBatch,
  validateTreatmentGuideFile,
} from "../src/lib/treatmentGuides.js";

test("validateTreatmentGuideFile enforces PDF type, non-empty, and 15 MB cap", () => {
  assert.equal(validateTreatmentGuideFile({ name: "guide.pdf", type: "application/pdf", size: 600_000 }).ok, true);
  assert.equal(validateTreatmentGuideFile({ name: "guide.PDF", type: "", size: 1024 }).ok, true);
  assert.equal(validateTreatmentGuideFile({ name: "photo.png", type: "image/png", size: 1024 }).ok, false);
  assert.equal(validateTreatmentGuideFile({ name: "empty.pdf", type: "application/pdf", size: 0 }).ok, false);
  assert.equal(
    validateTreatmentGuideFile({ name: "huge.pdf", type: "application/pdf", size: MAX_TREATMENT_GUIDE_BYTES + 1 }).ok,
    false,
  );
});

test("buildTreatmentGuidesListUrl and buildTreatmentGuideUploadUrl target library and patient scopes", () => {
  assert.equal(
    buildTreatmentGuidesListUrl({ apiBase: "/api", doctorId: "mp_marwa", scope: "library", query: "Mounjaro" }),
    "/api/doctor/treatment-guides?doctor_id=mp_marwa&scope=library&q=Mounjaro",
  );
  assert.equal(
    buildTreatmentGuidesListUrl({ apiBase: "/api", doctorId: "mp_marwa", patientId: "pat_123" }),
    "/api/doctor/patients/pat_123/treatment-guides?doctor_id=mp_marwa",
  );
  assert.equal(
    buildTreatmentGuideUploadUrl({
      apiBase: "/api",
      doctorId: "mp_marwa",
      patientId: "pat_123",
      filename: "Treatment guide.pdf",
      medicationName: "Mounjaro 5mg",
    }),
    "/api/doctor/patients/pat_123/treatment-guides?doctor_id=mp_marwa&filename=Treatment+guide.pdf&medication_name=Mounjaro+5mg",
  );
});

test("uploadTreatmentGuideBatch uploads 7 PDFs sequentially as application/pdf and reports progress", async () => {
  const requests = [];
  const progressEvents = [];
  const files = Array.from({ length: 7 }, (_, idx) => ({
    name: `Treatment guide ${idx + 1}.pdf`,
    type: "application/pdf",
    size: 610_000 + idx * 1000,
  }));

  const result = await uploadTreatmentGuideBatch(
    {
      apiBase: "https://api-prod.dardoc.com",
      doctorId: "mp_marwa",
      files,
      medicationName: "GLP-1",
      notes: "Batch upload",
      onProgress: (ev) => progressEvents.push(ev),
    },
    async (url, options) => {
      requests.push({ url, method: options.method, contentType: options.headers["Content-Type"], body: options.body });
      const guideId = requests.length;
      return {
        ok: true,
        status: 201,
        json: async () => ({ treatment_guide: { guide_id: guideId, filename: options.body.name } }),
      };
    },
  );

  assert.equal(result.uploaded.length, 7);
  assert.equal(result.failed.length, 0);
  assert.equal(requests.length, 7);
  assert.equal(progressEvents.length, 7);
  assert.equal(requests[0].method, "POST");
  assert.equal(requests[0].contentType, "application/pdf");
  assert.match(requests[0].url, /\/doctor\/treatment-guides\?.*filename=Treatment\+guide\+1\.pdf/);
  assert.equal(formatFileSize(610_000), "596 KB");
  assert.equal(formatFileSize(2 * 1024 * 1024), "2.0 MB");
});
