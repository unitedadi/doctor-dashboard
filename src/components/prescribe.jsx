import PrescriptionItems from "./PrescriptionItems.jsx";
import { BHealthPhoto } from "./BHealthPhoto.js";
import { loadDoctorSupplementProducts } from "../lib/doctorSupplementProducts.js";
import { bHealthUrl, fetchBHealth, failedBHealth, isBHealthItem, bHealthIssue, prescriptionItems } from "../lib/bHealthFormulary.js";
import PatientDemographics from "./patientDemographics.jsx";
import RefillMedicationContext from "./refillMedicationContext.jsx";
import * as React from "react";
import { API_BASE, DOCTOR_ID, LAB_CATALOG_API_BASE, LAB_CATALOG_SELLER_ID, NEEDLES_PRODUCT_ID, SUPPLEMENT_SELLER_ID } from "../config.js";
import { fetchJson } from "../lib/authFetch.js";

/* global React */
const { useEffect: useEffectR, useMemo: useMemoR, useRef: useRefR, useState: useStateR } = React;

import BHealthPicker from "./BHealthPicker.jsx";
const BH = {key:"b-health",label:"B. Health"};
const TRACKS = [
  { key: "weight-loss", label: "Weight loss", summary: "Doctor-prescribed weight loss medication with ongoing support." },
  { key: "peptides", label: "Peptides", summary: "Doctor-prescribed peptide care plan with ongoing support." },
];
const SUPPLEMENTS_CATALOG = {
  key: "supplements",
  label: "Supplements",
  summary: "Doctor-prescribed supplements with shipment support.",
};
const NEEDLES_CATALOG = {
  key: "needles",
  label: "Needles",
};
const AUTO_NEEDLES_CART_ID = `auto-needles:${NEEDLES_PRODUCT_ID}`;
const ALL_TRACK = "all";

function titleCase(value) {
  return String(value || "")
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function patientInitials(name) {
  const parts = String(name || "Patient").trim().split(/\s+/).filter(Boolean);
  return (parts[0]?.[0] || "P") + (parts[1]?.[0] || "");
}

function formatPrice(fils) {
  if (typeof fils !== "number" || !Number.isFinite(fils)) return "";
  return new Intl.NumberFormat("en-AE", {
    style: "currency",
    currency: "AED",
    maximumFractionDigits: 0,
  }).format(fils / 100);
}

function priceFils(value) {
  if (value === null || value === undefined || value === "") return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined;
}

function cartItemPriceLabel(item) {
  const unitPrice = priceFils(item?.price_fils);
  return unitPrice === undefined ? "Price unavailable" : formatPrice(unitPrice * item.quantity);
}

function toNumber(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function inventoryAvailability(product) {
  const inventory = product?.inventory || product?.seller_offer?.inventory || {};
  const available = toNumber(
    inventory.available_qty
      ?? inventory.total_available_qty
      ?? inventory.available
      ?? product?.available_qty
  );
  return available === undefined ? undefined : Math.max(0, Math.floor(available));
}

function supplementQuantityLimit(product) {
  const available = inventoryAvailability(product);
  if (available === undefined) return 5;
  return Math.max(0, Math.min(5, available));
}

function productQuantityLimit(product, catalogKey) {
  if (catalogKey===BH.key) return product.available?12:0;
  if (catalogKey !== SUPPLEMENTS_CATALOG.key) return 5;
  return supplementQuantityLimit(product);
}

function productStockLabel(product, catalogKey) {
  if (catalogKey !== SUPPLEMENTS_CATALOG.key) return "";
  const available = product?.available_qty;
  if (available === undefined) return "";
  return available === 1 ? "1 available" : `${available} available`;
}

function isOutOfStock(product, catalogKey) {
  return catalogKey === SUPPLEMENTS_CATALOG.key && product?.available_qty !== undefined && product.available_qty <= 0;
}

function compactList(value) {
  if (!Array.isArray(value)) return "";
  return value
    .map((item) => {
      if (typeof item === "string" || typeof item === "number") return String(item);
      if (item && typeof item === "object") return item.name || item.label || item.value || "";
      return "";
    })
    .map((item) => item.trim())
    .filter(Boolean)
    .join(", ");
}

function labCatalogNameKey(value) {
  return String(value || "").trim().toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function labProductMetadata(product) {
  return product?.attributes_json?.lab || {};
}

function mapDevLabBiomarker(product) {
  const lab = labProductMetadata(product);
  return {
    product_id: product.product_uuid,
    kind: "BIOMARKER",
    name: product.seller_offer?.display_name || product.default_name || lab.name || product.product_uuid,
    price_fils: Number(product.seller_offer?.price_aed_fils || lab.pricing?.price_aed_fils || 0),
    vat_included: product.vat_included !== false,
    sample_type: lab.sample_type_display || titleCase(lab.sample_type),
    tat_hours: toNumber(lab.tat_hours),
    tat_display: lab.tat_display || "",
    fasting_required: lab.fasting_required === true,
    biomarker_name: lab.biomarker_name || lab.name || product.default_name,
    included_biomarkers: [],
  };
}

function mapDevLabPackage(product, biomarkersByName) {
  const lab = labProductMetadata(product);
  const rawBiomarkers = Array.isArray(lab.biomarkers_v2) && lab.biomarkers_v2.length
    ? lab.biomarkers_v2
    : Array.isArray(lab.biomarkers_full) && lab.biomarkers_full.length
      ? lab.biomarkers_full
      : Array.isArray(lab.biomarkers) ? lab.biomarkers : [];
  const includedBiomarkers = rawBiomarkers.map((entry, index) => {
    const name = typeof entry === "string" ? entry : entry?.name;
    const matched = biomarkersByName.get(labCatalogNameKey(name));
    return {
      product_id: matched?.product_id || null,
      name: name || matched?.name || "Biomarker",
      sort_order: Number((typeof entry === "object" ? entry?.sort_order : null) || index + 1),
    };
  });
  return {
    product_id: product.product_uuid,
    kind: "PACKAGE",
    name: product.seller_offer?.display_name || product.default_name || lab.name || product.product_uuid,
    price_fils: Number(product.seller_offer?.price_aed_fils || lab.pricing?.price_aed_fils || 0),
    vat_included: product.vat_included !== false,
    sample_type: lab.sample_type_display || titleCase(lab.sample_type),
    tat_hours: toNumber(lab.tat_hours),
    tat_display: lab.tat_display || "",
    fasting_required: lab.fasting_required === true,
    biomarker_name: null,
    included_biomarkers: includedBiomarkers,
  };
}

function labTatLabel(item) {
  if (item?.tat_display) return item.tat_display;
  if (!item?.tat_hours) return "TAT not listed";
  if (item.tat_hours % 24 === 0) {
    const days = item.tat_hours / 24;
    return days === 1 ? "Within 1 day" : `Within ${days} days`;
  }
  return `Within ${item.tat_hours} hours`;
}

function formatDateTime(value) {
  if (!value) return "";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Dubai",
  }).format(new Date(value));
}

function mapPrescribablePatient(item) {
  return {
    key: `${item.patient_id}:${item.track_key}`,
    id: item.patient_id,
    customerId: item.customer_id,
    name: item.name || "Unknown patient",
    initials: item.initials || "P",
    age: item.age,
    sex: titleCase(item.sex),
    phone: item.phone,
    trackKey: item.track_key,
    doctorId: item.doctor_id,
    subscriptionId: item.subscription_id,
    subscriptionStatus: item.subscription_status,
    latestCompletedConsultationId: item.latest_completed_consultation_id,
    latestCompletedAt: item.latest_completed_at,
    canPrescribe: item.can_prescribe === true,
  };
}

function productDetails(product, trackKey) {
  const attrs = product.attributes_json || {};
  if (trackKey === NEEDLES_CATALOG.key) {
    return {
      name: product.name,
      price: formatPrice(product.price_fils),
      strength: "Injection supply",
      frequency: "Auto-added for Mounjaro",
      packSize: "Needles",
      category: "Needles",
      instructions: "Use as directed with the prescribed Mounjaro pen.",
    };
  }
  if (trackKey === SUPPLEMENTS_CATALOG.key) {
    const supplement = attrs.supplement || {};
    const ingredients = compactList(supplement.ingredients);
    const concentration = compactList(supplement.concentration);
    return {
      name: product.name,
      price: formatPrice(product.price_fils),
      strength: [ingredients, concentration].filter(Boolean).join(" · "),
      frequency: supplement.dosage || supplement.serving || "Supplement",
      packSize: supplement.pack_size || supplement.quantity || supplement.form,
      category: titleCase(supplement.category || attrs.category || product.category),
      instructions: supplement.instructions || "Use as directed by your DarDoc physician.",
    };
  }
  const productCategory = String(attrs.category || attrs.product_category || product.category || "").toUpperCase();
  const source = productCategory === "PEPTIDE" ? attrs.peptide : attrs.weight_loss;
  const dosage = source?.dosage || {};
  const specs = source?.specs || [];
  const strength = dosage.strength || specs.find((item) => item.label === "Strength")?.value;
  const frequency = dosage.frequency || specs.find((item) => item.label === "How to use")?.value;
  return {
    name: product.name,
    price: formatPrice(product.price_fils),
    strength,
    frequency,
    packSize: dosage.packSize || specs.find((item) => item.label === "Quantity")?.value,
    category: titleCase(attrs.category || product.category),
    instructions: source?.clinical?.dosingNote || "Use as directed by your DarDoc physician.",
  };
}

function mapShipmentProduct(product) {
  const offer = product.seller_offer || {};
  const priceFils = toNumber(offer.price_aed_fils) ?? toNumber(product.price_fils);
  const productId = product.product_uuid || product.product_id;
  const availableQty = inventoryAvailability(product);
  return {
    product_id: productId,
    vertical_id: "shipments",
    name: offer.display_name || product.default_name || product.name || productId,
    price_fils: priceFils,
    vat_included: product.vat_included === true,
    active: String(product.status || "").toUpperCase() !== "INACTIVE",
    category: product.category,
    attributes_json: product.attributes_json || {},
    available_qty: availableQty,
    inventory: product.inventory || null,
  };
}

function mapSupplementProduct(product) {
  return mapShipmentProduct(product);
}

async function fetchNeedlesCatalogProduct(sellerId) {
  const params = new URLSearchParams({
    seller_id: sellerId,
    view: "full",
  });
  const data = await fetchJson(`${API_BASE}/verticals/shipments/products/${encodeURIComponent(NEEDLES_PRODUCT_ID)}?${params.toString()}`);
  const mapped = mapShipmentProduct({ ...data.product, seller_offer: data.seller_offer });
  return {
    ...mapped,
    details: productDetails(mapped, NEEDLES_CATALOG.key),
  };
}

function isMounjaroProduct(product) {
  return /mounjaro/i.test(product?.name || "");
}

function requiredNeedlesQuantity(items) {
  return items.reduce((sum, item) => {
    if (item.autoAdded) return sum;
    return isMounjaroProduct(item) ? sum + item.quantity : sum;
  }, 0);
}

function makeAutoNeedlesCartItem(needlesProduct, quantity) {
  return {
    id: AUTO_NEEDLES_CART_ID,
    product_id: needlesProduct.product_id,
    vertical_id: needlesProduct.vertical_id,
    name: needlesProduct.name,
    price_fils: needlesProduct.price_fils,
    quantity,
    doctor_instructions: needlesProduct.details.instructions,
    details: needlesProduct.details,
    catalogKey: NEEDLES_CATALOG.key,
    autoAdded: true,
  };
}

function syncAutoNeedles(items, needlesProduct, dismissed = false) {
  const withoutAutoNeedles = items.filter((item) => item.id !== AUTO_NEEDLES_CART_ID);
  const quantity = requiredNeedlesQuantity(withoutAutoNeedles);
  if (!quantity || !needlesProduct || dismissed) return withoutAutoNeedles;
  return [...withoutAutoNeedles, makeAutoNeedlesCartItem(needlesProduct, quantity)];
}

function cartItemCatalogLabel(item, fallbackTrackLabel) {
  if (item.autoAdded) return "Auto-added needles";
  if (item.catalogKey===BH.key) return BH.label;
  if (item.catalogKey === SUPPLEMENTS_CATALOG.key) return "Supplements";
  if (item.catalogKey === NEEDLES_CATALOG.key) return "Needles";
  return TRACKS.find((track) => track.key === item.catalogKey)?.label || fallbackTrackLabel;
}

function prescriptionWorkflowCopy(workflowMode, activeTrack, patientsLoading) {
  const trackLabel = activeTrack?.label || "Rx";
  const copy = {
    reissue: {
      title: "Re-issue prescription",
      subtitle: "Correct medication before dispatch and keep the earlier prescription in the patient file.",
      reviewTitle: "Review prescription",
      typeLabel: "Replacement prescription",
      cta: "Re-issue prescription",
      pendingCta: "Re-issuing...",
      success: "Prescription re-issued",
    },
    quickwlp: {
      title: `Issue ${trackLabel} prescription`,
      subtitle: "Select medication, quantity, and instructions. Checkout is sent after the prescription is issued.",
      reviewTitle: "Review prescription",
      typeLabel: `${trackLabel} quick consult prescription`,
      cta: "Issue prescription",
      pendingCta: "Issuing...",
      success: "Prescription issued",
    },
    refill: {
      title: "Issue refill prescription",
      subtitle: "Review the refill request, confirm medication, and issue the next prescription.",
      reviewTitle: "Review refill",
      typeLabel: "Refill prescription",
      cta: "Issue refill prescription",
      pendingCta: "Issuing...",
      success: "Refill prescription issued",
    },
    followup: {
      title: "Follow-up prescription",
      subtitle: `Select medication and issue the next ${trackLabel.toLowerCase()} prescription.`,
      reviewTitle: "Review prescription",
      typeLabel: "Follow-up prescription",
      cta: "Issue follow-up prescription",
      pendingCta: "Issuing...",
      success: "Follow-up prescription issued",
    },
    issue: {
      title: "Issue prescription",
      subtitle: patientsLoading ? "Loading members" : "Select a member, review their clinical details, and issue the prescription.",
      reviewTitle: "Review prescription",
      typeLabel: "Initial prescription",
      cta: "Issue prescription",
      pendingCta: "Issuing...",
      success: "Prescription issued",
    },
  };
  return copy[workflowMode] || copy.issue;
}

function publishButtonLabel(workflowCopy, publishing) {
  return publishing ? workflowCopy.pendingCta : workflowCopy.cta;
}

function issuedItemLabel(item) {
  return `${item.name} ×${item.quantity}`;
}

function PrescriptionCompletion({ completion, onBack, originLabel }) {
  return (
    <section className="rx-completion" role="status">
      <span aria-hidden="true">✓</span>
      <h2>{completion.title}</h2>
      <p>{completion.patient}</p>
      <dl>
        <div>
          <dt>{completion.itemLabel || "Issued"}</dt>
          <dd>
            <PrescriptionItems items={completion.lines} label={issuedItemLabel}>
              {completion.items}
            </PrescriptionItems>
          </dd>
        </div>
        <div><dt>Total</dt><dd>{completion.total}</dd></div>
        <div><dt>Dubai time</dt><dd>{completion.at}</dd></div>
      </dl>
      <p className="rx-completion-next">
        <span>What happens next</span>
        {completion.next || "The clinical issue is complete. Payment and fulfilment remain in their existing backend workflow."}
      </p>
      {onBack ? <button type="button" className="dd-btn-block" onClick={onBack}>Back to {originLabel || "workspace"}</button> : null}
    </section>
  );
}

function parseAmendItems(value) {
  if (!value) return [];
  if (Array.isArray(value)) return value;
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function listItems(value) {
  return Array.isArray(value) ? value : [];
}

function normalizeProductIdentity(product) {
  return {
    ...product,
    product_id: product?.product_id || product?.product_uuid || product?.id || "",
  };
}

function ReviewChecklist({ patient, isQuickWlpMode, typeLabel, sellerName, promoCode, originLabel }) {
  if (!patient) {
    return (
      <div className="rx-review-empty">
        Choose a member before building a prescription.
      </div>
    );
  }
  return (
    <div className="rx-review">
      <div className="rx-review-row">
        <span>Patient</span>
        <strong>{patient.name}</strong>
      </div>
      <div className="rx-review-row">
        <span>Type</span>
        <strong>{typeLabel}</strong>
      </div>
      <div className="rx-review-row">
        <span>Origin</span>
        <strong>{originLabel || "Clinical workspace"}</strong>
      </div>
      {isQuickWlpMode && (
        <div className="rx-review-row">
          <span>Checkout seller</span>
          <strong>{sellerName}</strong>
        </div>
      )}
      {isQuickWlpMode && promoCode && (
        <div className="rx-review-row">
          <span>Customer promo</span>
          <strong>{promoCode} · applied automatically</strong>
        </div>
      )}
    </div>
  );
}

function prescriptionItemLabel(items) {
  return listItems(items)
    .map((item) => {
      const name = item?.name || item?.title || item?.product_name || "Medication";
      const quantity = Math.max(1, Number(item?.quantity || 1));
      return `${name}${quantity > 1 ? ` x${quantity}` : ""}`;
    })
    .join(", ");
}

function safetyList(value) {
  return listItems(value)
    .map((item) => {
      if (typeof item === "string" || typeof item === "number") return String(item);
      if (item && typeof item === "object") return item.name || item.label || item.value || "";
      return "";
    })
    .map((item) => item.trim())
    .filter(Boolean)
    .join(", ");
}

function numberOrNull(value) {
  const normalized = String(value ?? "").trim();
  if (!normalized) return null;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function multilineToList(value) {
  return String(value || "")
    .split(/\n|,/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function incompleteClinicalFields(chart) {
  return Array.from(new Set(
    listItems(chart?.clinical?.assessment?.submissions)
      .filter((submission) => submission?.validation_status === "INCOMPLETE_CLINICAL_DETAILS")
      .flatMap((submission) => listItems(submission?.missing_clinical_fields))
      .map((field) => String(field || "").trim())
      .filter(Boolean)
  ));
}

function clinicalFieldLabel(value) {
  return String(value || "").replace(/_/g, " ");
}

function updateClinicalProfile(patientId, body) {
  return fetchJson(`${API_BASE}/doctor/patients/${encodeURIComponent(patientId)}/clinical-profile?doctor_id=${DOCTOR_ID}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

function firstRefillValue(source, keys) {
  for (const key of keys) {
    const value = source?.[key];
    if (value !== null && value !== undefined && value !== "") return value;
  }
  return "";
}

function refillReviewContext(item) {
  if (!item) return null;
  const answers = item.questionnaire || item.answers || item.answers_json || item.form || item;
  const sideEffects = firstRefillValue(answers, ["side_effects", "sideEffects"]);
  return {
    medicationContext: item.medication_context,
    medication: item.current_medication || item.medication_name || item.product_name || item.current_care_plan?.title || "",
    dose: item.current_dose || item.dose || item.current_care_plan?.dose || "",
    doseRequest: firstRefillValue(answers, ["dosage_adjustment", "dose_adjustment", "dosePreference", "dose_preference"]),
    currentWeight: firstRefillValue(answers, ["current_weight_kg", "current_weight", "weight_kg"]),
    progress: firstRefillValue(answers, ["weight_loss_last_month", "total_progress", "weight_loss_range", "progress"]),
    sideEffects,
    sideEffectsPresent: Boolean(sideEffects && String(sideEffects).toUpperCase() !== "NONE"),
    delivery: firstRefillValue(answers, ["delivery_experience", "delivery_rating", "experience"]),
    message: firstRefillValue(answers, ["doctor_message", "message_to_doctor", "message"]),
  };
}

function RefillReviewContext({ context, loading, error, onRetry }) {
  if (loading) return <div className="rx-refill-context loading">Loading refill review…</div>;
  if (error) return <div className="rx-refill-context" role="alert">{error} <button className="btn-ghost" onClick={onRetry}>Try again</button></div>;
  if (!context) return null;
  const value = (input) => input ? titleCase(input) : "Not provided";
  const dosePreference = {
    STAY_CURRENT_DOSE: "Keep current dose",
    INCREASE_DOSE: "Request an increase",
    LOWER_DOSE: "Request a lower dose",
    DISCUSS_BY_PHONE: "Discuss by phone",
  }[context.doseRequest] || value(context.doseRequest);
  const progress = {
    LESS_THAN_4KG: "Less than 4 kg",
    FOUR_TO_SEVEN_KG: "4–7 kg",
    EIGHT_TO_TWELVE_KG: "8–12 kg",
    MORE_THAN_TWELVE_KG: "More than 12 kg",
  }[context.progress] || value(context.progress);
  return (
    <>
    <RefillMedicationContext context={context.medicationContext} />
    <section className="refill-checkin" aria-label="Patient check-in">
      <header className="refill-treatment-heading"><h3>Patient check-in</h3><span className="refill-checkin-source">Patient-reported</span></header>
      <dl className="refill-checkin-facts">
        {!context.medicationContext ? <div><dt>Previous medication</dt><dd>{[context.medication, context.dose].filter(Boolean).join(" · ") || "Not provided"}</dd></div> : null}
        <div><dt>Dose preference</dt><dd>{dosePreference}</dd></div>
        <div><dt>Current weight</dt><dd>{context.currentWeight ? `${context.currentWeight} kg` : "Not provided"}</dd></div>
        <div><dt>Weight progress</dt><dd>{progress}</dd></div>
      </dl>
      <div className={`refill-side-effects${context.sideEffectsPresent ? " attention" : ""}`}>
        <span>Side effects</span><strong>{String(context.sideEffects).toUpperCase() === "NONE" ? "None reported" : value(context.sideEffects)}</strong>
      </div>
      {context.message ? <blockquote className="refill-patient-message"><span>Message to doctor</span><p>{context.message}</p></blockquote> : null}
      <p className="refill-delivery-feedback">Delivery experience <span>{value(context.delivery)}</span></p>
    </section>
    </>
  );
}

function PrescriptionSafetyPanel({ loading, chart, error, eligible, refillMedicationContext }) {
  if (loading) {
    return (
      <div className="rx-safety-panel">
        <div className="rx-safety-head">
          <span>Clinical context for review</span>
          <strong>Loading chart...</strong>
        </div>
      </div>
    );
  }
  if (error) {
    return (
      <div className="rx-safety-panel muted">
        <div className="rx-safety-head">
          <span>Clinical context for review</span>
          <strong>Chart unavailable</strong>
        </div>
        <p>{errorCopy(error)}</p>
      </div>
    );
  }
  if (!chart) return null;

  const clinical = chart.clinical || {};
  const prescriptions = listItems(chart.prescriptions);
  const deliveries = listItems(chart.medication_delivery);
  const allergies = safetyList(clinical.allergies);
  const conditions = safetyList(clinical.conditions);
  const activeMedication = chart.current_medication?.name || safetyList(clinical.current_medications);
  const latestPrescription = prescriptions[0];
  const latestDelivery = deliveries[0];
  const linkedPrescription = refillMedicationContext?.prior_prescription;
  const linkedPlan = refillMedicationContext?.care_plans?.[0];
  const previousPurchase = refillMedicationContext?.previous_purchase;
  const latestAssessment = listItems(clinical.assessment?.submissions)[0];
  const rows = [
    { label: "Allergies", value: allergies || "None recorded", tone: allergies ? "warn" : "neutral" },
    { label: "Conditions", value: conditions || "None recorded", tone: "neutral" },
    { label: "Current medication", value: activeMedication || "Not listed", tone: "neutral" },
    {
      label: refillMedicationContext ? "Linked prescription / plan" : "Last prescription",
      value: refillMedicationContext
        ? linkedPrescription ? [prescriptionItemLabel(linkedPrescription.items), formatDateTime(linkedPrescription.issued_at)].filter(Boolean).join(" · ")
          : linkedPlan ? [linkedPlan.title, formatDateTime(linkedPlan.published_at)].filter(Boolean).join(" · ")
          : "Clinical history unavailable — review with patient"
        : latestPrescription
        ? [prescriptionItemLabel(latestPrescription.items), formatDateTime(latestPrescription.issued_at)].filter(Boolean).join(" · ")
        : "No prescription history",
      tone: "neutral",
    },
    {
      label: refillMedicationContext ? "Previous purchase" : "Medication order",
      value: refillMedicationContext
        ? previousPurchase ? [previousPurchase.order_id, previousPurchase.delivered_at ? "Delivered" : "Paid", formatDateTime(previousPurchase.delivered_at || previousPurchase.paid_at)].join(" · ")
          : "Previous purchase details unavailable"
        : latestDelivery
        ? [latestDelivery.status ? titleCase(latestDelivery.status) : "", formatDateTime(latestDelivery.delivered_at || latestDelivery.paid_at)].filter(Boolean).join(" · ")
        : "No paid medication order",
      tone: latestDelivery?.paid_at && !latestDelivery?.delivered_at ? "warn" : "neutral",
    },
    {
      label: "Latest assessment",
      value: latestAssessment?.submitted_at ? formatDateTime(latestAssessment.submitted_at) : "Not available",
      tone: "neutral",
    },
    ...(eligible === true ? [{ label: "Eligibility", value: "Backend eligible", tone: "clear" }] : []),
  ];

  return (
    <div className="rx-safety-panel">
      <div className="rx-safety-head">
        <span>Clinical context for review</span>
        <strong>Review before issuing</strong>
      </div>
      <div className="rx-safety-grid">
        {rows.map((row) => (
          <div className={`rx-safety-row ${row.tone}`} key={row.label}>
            <span>{row.label}</span>
            <strong>{row.value}</strong>
          </div>
        ))}
      </div>
    </div>
  );
}

function amendmentLineLabel(item) {
  const name = item?.name || item?.product_name || item?.productName || "Medication";
  const quantity = Math.max(1, Number(item?.quantity || 1));
  return `${name}${quantity > 1 ? ` x${quantity}` : ""}`;
}

function AmendmentOriginalPrescription({ items, status, compact = false }) {
  const lines = listItems(items);
  if (!lines.length) return null;
  return (
    <div className={compact ? "rx-amend-original compact" : "rx-amend-original"}>
      <div className="rx-amend-original-head">
        <span>Original prescription</span>
        <strong>{status === "PAID" ? "Paid · before dispatch" : "Current prescription"}</strong>
      </div>
      <div className="rx-amend-original-list">
        {lines.map((item, index) => (
          <div className="rx-amend-original-item" key={`${item?.product_id || item?.name || index}-${index}`}>
            <BHealthPhoto item={item} />
            <strong>{amendmentLineLabel(item)}</strong>
            {(item?.doctor_instructions || item?.doctorInstructions) && (
              <p>{item.doctor_instructions || item.doctorInstructions}</p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function AmendmentReviewPanel({
  patient,
  amendItems,
  amendStatus,
  cart,
  cartTotal,
  amendReason,
  setAmendReason,
  updateCartInstructions,
  removeCart,
  hasUnpricedCartItems,
  supplementIssue,
  canPublish,
  publishPrescription,
  publishing,
  I,
}) {
  return (
    <>
      <div className="rx-amend-side-head">
        <span>Re-issue prescription</span>
        <strong>{patient?.name || "Patient"}</strong>
      </div>

      <div className="rx-amend-compare">
        <AmendmentOriginalPrescription items={amendItems} status={amendStatus} compact />

        <div className="rx-amend-replacement">
        <div className="rx-amend-section-title">
          <span>New prescription</span>
          <strong>{cart.length ? (hasUnpricedCartItems ? "Price unavailable" : formatPrice(cartTotal)) : "Not ready"}</strong>
        </div>
        <div className="rx-cart rx-cart-amend">
          {!patient ? (
            <div className="empty">Patient context is missing.</div>
          ) : cart.length === 0 ? (
            <div className="empty">Select medication from the catalog.</div>
          ) : cart.map((item) => (
            <div key={item.id} className="rx-cart-item">
              <BHealthPhoto item={item} />
              <span className="x" onClick={() => removeCart(item.id)}>{I.x}</span>
              <div className="nm">{item.name}</div>
              <div className="rx-cart-meta">
                <span>Qty {item.quantity}</span>
                <span>{cartItemPriceLabel(item)}</span>
              </div>
              <label>Instructions for {item.name}<textarea className="rx-amend-instructions" aria-label={`Instructions for ${item.name}`} maxLength={1000} value={item.doctor_instructions || ""} onChange={event => updateCartInstructions(item.id,event.target.value)} /></label>
            </div>
          ))}
        </div>
        </div>
      </div>

      {supplementIssue ? <div className="rx-issue-note">{supplementIssue}</div> : hasUnpricedCartItems ? (
        <div className="rx-issue-note">A current catalogue price is unavailable. Refresh the catalogue before re-issuing.</div>
      ) : null}

      <p className="rx-amend-consequence">Issuing this replacement keeps the original version in the patient file. Paid price changes require Ops review; no charge or refund is automatic.</p>

      <div className="field-block rx-amend-reason">
        <label htmlFor="rx-amend-reason">Reason</label>
        <textarea
          id="rx-amend-reason"
          value={amendReason}
          onChange={(event) => setAmendReason(event.target.value)}
          placeholder="Why is the prescription being re-issued?"
        />
      </div>

      <button
        className="dd-btn-block"
        disabled={!canPublish}
        style={{ opacity: canPublish ? 1 : 0.4, cursor: canPublish ? "pointer" : "not-allowed" }}
        onClick={publishPrescription}
      >
        {publishing ? "Re-issuing..." : "Re-issue prescription"}
      </button>
    </>
  );
}

function errorCopy(error, payload) {
  const copy = {
    patient_profile_incomplete: "Complete the patient’s details below, then issue the prescription again.",
    doctor_not_found: "Doctor profile is missing or inactive.",
    doctor_track_not_enabled: "Dr. Sami is not enabled for this Rx track yet.",
    rx_prescription_completed_consultation_required: "A completed consultation is required before issuing this prescription.",
    rx_prescription_product_not_allowed_for_track: "One of the selected products is not allowed for this track.",
    rx_prescription_product_not_found: "One of the selected products is no longer available in the catalog.",
    rx_prescription_insufficient_inventory: payload?.product_name
      ? `${payload.product_name} has only ${payload.available_quantity ?? 0} available.`
      : "One of the selected supplements does not have enough stock.",
    quickwlp_request_not_found: "This Quick WLP request is no longer available.",
    quickwlp_prescription_product_not_allowed: "One of the selected products is not allowed for Quick WLP checkout.",
    quickwlp_prescription_product_not_found: "One of the selected products is no longer available in the catalog.",
    doctor_lab_consultation_not_completed: "Complete the consultation before prescribing lab tests.",
    doctor_lab_patient_customer_mismatch: "This member is not linked to the selected customer.",
    doctor_lab_catalog_selection_invalid: "One or more selected lab tests are no longer available.",
    doctor_lab_product_not_found: "One of the selected lab tests is no longer available. Refresh the catalog and try again.",
    doctor_lab_request_already_active: "This consultation already has an active lab request.",
    rx_clinical_details_incomplete: payload?.missing_fields?.length
      ? `Complete ${payload.missing_fields.map(clinicalFieldLabel).join(", ")} before issuing this prescription.`
      : "Complete the missing clinical details before issuing this prescription.",
    valid_idempotency_key_required: "Could not safely submit this lab request. Please try again.",
  };
  return copy[error] || error || "Could not issue this prescription.";
}

function PrescriptionClinicalProfileModal({ chart, onClose, onSaved }) {
  const clinical = chart?.clinical || {};
  const demographics = clinical.demographics || {};
  const basic = clinical.assessment?.basic || {};
  const medicationText = basic.regular_medications
    || basic.regular_medications_text
    || listItems(clinical.current_medications).map((item) => item?.name || item).filter(Boolean).join("\n");
  const [draft, setDraft] = useStateR({
    height_cm: demographics.height_cm ?? "",
    current_weight_kg: demographics.weight_kg ?? "",
    allergies_text: listItems(clinical.allergies).join("\n"),
    conditions_text: listItems(clinical.conditions).join("\n"),
    regular_medications_text: medicationText,
    pregnancy_status: basic.pregnancy_status ?? "",
    breastfeeding_status: basic.breastfeeding_status ?? "",
  });
  const [saving, setSaving] = useStateR(false);
  const [saveError, setSaveError] = useStateR("");
  const conditionsComplete = multilineToList(draft.conditions_text).length > 0;

  const setField = (field, value) => {
    setDraft((current) => ({ ...current, [field]: value }));
  };

  const save = async () => {
    if (!conditionsComplete) {
      setSaveError("Record the condition, or enter No known medical conditions.");
      return;
    }
    setSaving(true);
    setSaveError("");
    try {
      const result = await updateClinicalProfile(chart.patient.id, {
        height_cm: numberOrNull(draft.height_cm),
        current_weight_kg: numberOrNull(draft.current_weight_kg),
        allergies_json: { types: multilineToList(draft.allergies_text) },
        medical_conditions_json: { selected: multilineToList(draft.conditions_text) },
        regular_medications_text: String(draft.regular_medications_text || "").trim() || null,
        pregnancy_status: String(draft.pregnancy_status || "").trim() || null,
        breastfeeding_status: String(draft.breastfeeding_status || "").trim() || null,
      });
      onSaved(result.patient_file);
    } catch (err) {
      setSaveError(err.message || "Could not update the clinical profile.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="quickwlp-dialog-backdrop clinical-profile-dialog-backdrop">
      <div className="quickwlp-dialog clinical-profile-dialog" role="dialog" aria-modal="true" aria-labelledby="prescription-clinical-profile-title">
        <div className="quickwlp-dialog-head">
          <div>
            <div id="prescription-clinical-profile-title" className="quickwlp-dialog-title">Update clinical profile</div>
            <p>Review the corrected clinical details before issuing the prescription.</p>
          </div>
          <button type="button" className="btn-ghost" onClick={onClose} disabled={saving}>Close</button>
        </div>
        <div className="clinical-profile-form">
          <label><span>Height</span><input value={draft.height_cm} onChange={(event) => setField("height_cm", event.target.value)} placeholder="cm" inputMode="decimal" /></label>
          <label><span>Weight</span><input value={draft.current_weight_kg} onChange={(event) => setField("current_weight_kg", event.target.value)} placeholder="kg" inputMode="decimal" /></label>
          <label>
            <span>Pregnancy</span>
            <select value={draft.pregnancy_status} onChange={(event) => setField("pregnancy_status", event.target.value)}>
              <option value="">Not recorded</option>
              <option value="No">No</option>
              <option value="Yes, I am currently pregnant">Yes, currently pregnant</option>
              <option value="I am trying to conceive or planning a pregnancy">Trying to conceive or planning a pregnancy</option>
            </select>
          </label>
          <label>
            <span>Breastfeeding</span>
            <select value={draft.breastfeeding_status} onChange={(event) => setField("breastfeeding_status", event.target.value)}>
              <option value="">Not recorded</option>
              <option value="No">No</option>
              <option value="Yes">Yes</option>
            </select>
          </label>
          <label><span>Allergies</span><textarea value={draft.allergies_text} onChange={(event) => setField("allergies_text", event.target.value)} placeholder="One per line" /></label>
          <label><span>Medical conditions</span><textarea value={draft.conditions_text} onChange={(event) => setField("conditions_text", event.target.value)} placeholder="One per line, or No known medical conditions" /></label>
          <label className="clinical-profile-form-wide"><span>Current medications</span><textarea value={draft.regular_medications_text} onChange={(event) => setField("regular_medications_text", event.target.value)} placeholder="One per line" /></label>
        </div>
        {saveError ? <div className="quickwlp-dialog-error">{saveError}</div> : null}
        <div className="quickwlp-dialog-actions">
          <button type="button" className="btn-ghost" onClick={onClose} disabled={saving}>Cancel</button>
          <button type="button" className="btn-primary" onClick={save} disabled={saving || !conditionsComplete}>{saving ? "Saving" : "Save clinical profile"}</button>
        </div>
      </div>
    </div>
  );
}

function PrescribeView({
  initialPatientId,
  initialCustomerId,
  initialTrackKey,
  initialConsultationId,
  initialConsultationSource,
  initialRefillRequestId,
  initialPrescriptionMode,
  initialOrderMode,
  initialQuickWlpLeadId,
  initialQuickWlpName,
  initialQuickWlpPhone,
  initialQuickWlpWhatsapp,
  initialQuickWlpEmail,
  initialQuickWlpDoctorId,
  initialQuickWlpTrackKey,
  initialQuickWlpSellerId,
  initialQuickWlpSellerName,
  initialQuickWlpPromoCode,
  initialAmendSource,
  initialAmendId,
  initialAmendItems,
  initialPatientName,
  initialPatientPhone,
  originLabel,
  onBack,
  onSent,
}) {
  const { I, Avatar, ClinicalContextBanner, ActionToast } = window.DD_UI;
  const isQuickWlpMode = Boolean(initialQuickWlpLeadId);
  const [patients, setPatients] = useStateR([]);
  const [selectedPatientKey, setSelectedPatientKey] = useStateR("");
  const [patientTrackFilter, setPatientTrackFilter] = useStateR(ALL_TRACK);
  const [patientQuery, setPatientQuery] = useStateR("");
  const [trackKey, setTrackKey] = useStateR("weight-loss");
  const [productCatalogKey, setProductCatalogKey] = useStateR("weight-loss");
  const [query, setQuery] = useStateR("");
  const [products, setProducts] = useStateR([]);
  const [cart, setCart] = useStateR([]);
  const [patientsLoading, setPatientsLoading] = useStateR(true);
  const [productsLoading, setProductsLoading] = useStateR(false);
  const [needlesProduct, setNeedlesProduct] = useStateR(null);
  const [autoNeedlesDismissed, setAutoNeedlesDismissed] = useStateR(false);
  const [publishing, setPublishing] = useStateR(false);
  const [demographicsReady, setDemographicsReady] = useStateR(false);
  const [error, setError] = useStateR("");
  const [sentToast, setSentToast] = useStateR("");
  const [completion, setCompletion] = useStateR(null);
  const [amendReason, setAmendReason] = useStateR("");
  const [amendPrefilled, setAmendPrefilled] = useStateR(false);
  const [patientChart, setPatientChart] = useStateR(null);
  const [patientChartLoading, setPatientChartLoading] = useStateR(false);
  const [patientChartError, setPatientChartError] = useStateR("");
  const [clinicalProfileOpen, setClinicalProfileOpen] = useStateR(false);
  const [clinicalBlockerFields, setClinicalBlockerFields] = useStateR([]);
  const [orderMode, setOrderMode] = useStateR(initialOrderMode === "lab" ? "lab" : "medication");
  const [labPackages, setLabPackages] = useStateR([]);
  const [labBiomarkers, setLabBiomarkers] = useStateR([]);
  const [labQuery, setLabQuery] = useStateR("");
  const [labCatalogLoading, setLabCatalogLoading] = useStateR(false);
  const [selectedLabPackageId, setSelectedLabPackageId] = useStateR("");
  const [selectedLabBiomarkerIds, setSelectedLabBiomarkerIds] = useStateR([]);
  const [labSubmitting, setLabSubmitting] = useStateR(false);
  const [refillContext, setRefillContext] = useStateR(null);
  const [refillContextLoading, setRefillContextLoading] = useStateR(false);
  const [refillContextError, setRefillContextError] = useStateR("");
  const [refillContextRetry, setRefillContextRetry] = useStateR(0);
  const labIdempotencyKey = useRefR("");
  const prescriptionAttempt = useRefR(null);
  const quickWlpDoctorId = initialQuickWlpDoctorId || DOCTOR_ID;
  // Visit tracks (for example lab or IV) are not medication catalogue keys.
  // Preserve the consultation context; all medication tabs remain available.
  const consultTrackKey = initialQuickWlpTrackKey || initialTrackKey || "weight-loss";
  const quickWlpTrackKey = TRACKS.some((track) => track.key === consultTrackKey) ? consultTrackKey : "weight-loss";
  const quickWlpSellerId = initialQuickWlpSellerId || SUPPLEMENT_SELLER_ID;
  const quickWlpSellerName = initialQuickWlpSellerName || (initialQuickWlpSellerId ? initialQuickWlpSellerId : "DarDoc");
  const quickWlpPromoCode = initialQuickWlpPromoCode || "";
  const passedAmendItems = useMemoR(() => parseAmendItems(initialAmendItems), [initialAmendItems]);
  const chartAmendPrescription = listItems(patientChart?.prescriptions || patientChart?.rx_prescription_history)
    .find((item) => String(item?.id || item?.prescription_id || "") === String(initialAmendId || ""));
  const amendSource = initialAmendSource || chartAmendPrescription?.source || "";
  const amendItems = useMemoR(
    () => passedAmendItems.length ? passedAmendItems : parseAmendItems(chartAmendPrescription?.items),
    [chartAmendPrescription, passedAmendItems]
  );
  const isAmendMode = Boolean(initialAmendId && (initialPrescriptionMode === "reissue" || amendSource));

  const quickWlpPatient = useMemoR(() => {
    if (!isQuickWlpMode) return null;
    const name = initialQuickWlpName || "Quick WLP customer";
    const phone = initialQuickWlpPhone || initialQuickWlpWhatsapp || "";
    return {
      key: `quickwlp:${initialQuickWlpLeadId}:${quickWlpTrackKey}`,
      id: initialQuickWlpLeadId,
      labPatientId: initialPatientId || "",
      customerId: initialCustomerId || "",
      name,
      initials: patientInitials(name),
      age: null,
      sex: "",
      phone,
      email: initialQuickWlpEmail || "",
      whatsapp: initialQuickWlpWhatsapp || "",
      trackKey: quickWlpTrackKey,
      doctorId: quickWlpDoctorId,
      subscriptionStatus: "Quick Consult",
      latestCompletedAt: null,
      latestCompletedConsultationId: initialConsultationId || "",
      labConsultationSource: initialConsultationSource || "QUICKWLP",
      canPrescribe: true,
    };
  }, [initialConsultationId, initialConsultationSource, initialCustomerId, initialPatientId, initialQuickWlpEmail, initialQuickWlpLeadId, initialQuickWlpName, initialQuickWlpPhone, initialQuickWlpWhatsapp, isQuickWlpMode, quickWlpDoctorId, quickWlpTrackKey]);

  const amendmentPatient = useMemoR(() => {
    if (isQuickWlpMode || !isAmendMode || !initialPatientId) return null;
    const track = initialTrackKey || "weight-loss";
    return {
      key: `amend:${initialPatientId}:${track}`,
      id: initialPatientId,
      customerId: initialCustomerId || "",
      name: initialPatientName || "Patient",
      initials: patientInitials(initialPatientName || "Patient"),
      age: null,
      sex: "",
      phone: initialPatientPhone || "",
      email: "",
      whatsapp: "",
      trackKey: track,
      doctorId: DOCTOR_ID,
      subscriptionStatus: "",
      latestCompletedAt: null,
      canPrescribe: true,
    };
  }, [initialCustomerId, initialPatientId, initialPatientName, initialPatientPhone, initialTrackKey, isAmendMode, isQuickWlpMode]);

  const contextualPatient = useMemoR(() => {
    if (isQuickWlpMode || !initialPatientId) return null;
    const track = initialTrackKey || "weight-loss";
    return {
      key: `context:${initialPatientId}:${track}`,
      id: initialPatientId,
      customerId: initialCustomerId || "",
      name: initialPatientName || "Patient",
      initials: patientInitials(initialPatientName || "Patient"),
      age: null,
      sex: "",
      phone: initialPatientPhone || "",
      trackKey: track,
      doctorId: DOCTOR_ID,
      subscriptionStatus: "",
      latestCompletedConsultationId: initialConsultationId || "",
      latestCompletedAt: null,
      canPrescribe: true,
    };
  }, [initialConsultationId, initialCustomerId, initialPatientId, initialPatientName, initialPatientPhone, initialTrackKey, isQuickWlpMode]);

  const directoryPatient = patients.find((item) => item.key === selectedPatientKey);
  const rxPatient = useMemoR(() => directoryPatient
    ? {
      ...directoryPatient,
      name: directoryPatient.name === "Unknown patient" && contextualPatient?.name ? contextualPatient.name : directoryPatient.name,
      initials: directoryPatient.name === "Unknown patient" && contextualPatient?.initials ? contextualPatient.initials : directoryPatient.initials,
      phone: directoryPatient.phone || contextualPatient?.phone || "",
      customerId: directoryPatient.customerId || contextualPatient?.customerId || "",
    }
    : amendmentPatient || contextualPatient, [amendmentPatient, contextualPatient, directoryPatient]);
  const patient = isQuickWlpMode ? quickWlpPatient : rxPatient;
  const contextualRxMode = !isQuickWlpMode && Boolean(initialPatientId || initialCustomerId || initialRefillRequestId);
  const activeTrack = TRACKS.find((track) => track.key === trackKey) || TRACKS[0];
  const workflowMode = isAmendMode
    ? "reissue"
    : isQuickWlpMode
      ? "quickwlp"
      : initialRefillRequestId
        ? "refill"
        : initialPrescriptionMode || "issue";
  const workflowCopy = prescriptionWorkflowCopy(workflowMode, activeTrack, patientsLoading);
  const [formulary, setFormulary] = useStateR(null);
  const refreshFormulary = useRefR(null);
  const includesBH = cart.some(isBHealthItem);
  const watchBH = patient && orderMode === "medication" && (productCatalogKey === BH.key || includesBH);
  const formularyUrl = watchBH ? bHealthUrl({
    apiBase: API_BASE, doctorId: DOCTOR_ID, trackKey,
    quickWlp: isQuickWlpMode ? { doctorId: patient.doctorId || quickWlpDoctorId, trackKey: quickWlpTrackKey } : null,
  }) : "";
  const catalogue = formulary?.url === formularyUrl ? formulary : {};
  const supplementIssue = bHealthIssue(cart, catalogue);
  const activeProductCatalog = productCatalogKey===BH.key?BH:productCatalogKey === SUPPLEMENTS_CATALOG.key
    ? SUPPLEMENTS_CATALOG
    : TRACKS.find((track) => track.key === productCatalogKey) || activeTrack;
  const productCatalogs = [...TRACKS, SUPPLEMENTS_CATALOG, BH];
  const hasUnpricedCartItems = cart.some((item) => priceFils(item.price_fils) === undefined);
  const chartClinicalBlockerFields = useMemoR(() => incompleteClinicalFields(patientChart), [patientChart]);
  const missingClinicalFields = useMemoR(
    () => Array.from(new Set([...chartClinicalBlockerFields, ...clinicalBlockerFields])),
    [chartClinicalBlockerFields, clinicalBlockerFields]
  );
  const hasClinicalBlocker = !isQuickWlpMode && missingClinicalFields.length > 0;
  const refillContextReady = !initialRefillRequestId || Boolean(refillContext && !refillContextLoading && !refillContextError);
  const requiresIssueReason = !isAmendMode && !isQuickWlpMode && !initialRefillRequestId && (
    !initialConsultationId || initialPrescriptionMode === "direct" || (patientChart?.program?.subscription_status || patient?.subscriptionStatus) === "EXPIRED"
  );
  const canPublish = Boolean(refillContextReady && cart.length && !supplementIssue && !hasUnpricedCartItems && !hasClinicalBlocker && !publishing && patient && (!isQuickWlpMode || demographicsReady) && (isQuickWlpMode || patient.customerId) && (!(isAmendMode || requiresIssueReason) || amendReason.trim().length >= 3));
  const labPatientId = isQuickWlpMode ? patient?.labPatientId : patient?.id;
  const labConsultationId = initialConsultationId || patient?.latestCompletedConsultationId || "";
  const labConsultationSource = initialConsultationSource || (isQuickWlpMode ? "QUICKWLP" : "RX");
  const labContextReady = Boolean(patient && labPatientId && patient.customerId && labConsultationId);

  const loadPatients = React.useCallback(async () => {
    if (isQuickWlpMode) {
      setPatients([]);
      setPatientsLoading(false);
      setError("");
      return;
    }
    setPatientsLoading(true);
    setError("");
    try {
      const exactContext = Boolean(initialPatientId || initialCustomerId);
      const params = new URLSearchParams({
        doctor_id: DOCTOR_ID,
        limit: exactContext ? "10" : "100",
        offset: "0",
      });
      if (patientTrackFilter !== ALL_TRACK) params.set("track_key", patientTrackFilter);
      if (initialPatientId) params.set("patient_id", initialPatientId);
      if (initialCustomerId) params.set("customer_id", initialCustomerId);
      if (patientQuery.trim()) params.set("q", patientQuery.trim());
      const data = await fetchJson(`${API_BASE}/doctor/rx/prescribable-patients?${params.toString()}`);
      const nextPatients = (data.patients || []).map(mapPrescribablePatient);
      setPatients(nextPatients);
      setSelectedPatientKey((current) => {
        const deepLinked = initialPatientId
          ? nextPatients.find((item) => item.id === initialPatientId && (!initialTrackKey || item.trackKey === initialTrackKey))
            || nextPatients.find((item) => item.id === initialPatientId)
          : initialCustomerId
            ? nextPatients.find((item) => item.customerId === initialCustomerId && (!initialTrackKey || item.trackKey === initialTrackKey))
              || nextPatients.find((item) => item.customerId === initialCustomerId)
          : null;
        if (deepLinked) return deepLinked.key;
        if (current && nextPatients.some((item) => item.key === current)) return current;
        return "";
      });
    } catch (err) {
      setError(errorCopy(err.message, err.payload) || "Could not load prescribable patients.");
    } finally {
      setPatientsLoading(false);
    }
  }, [initialCustomerId, initialPatientId, initialTrackKey, isQuickWlpMode, patientQuery, patientTrackFilter]);

  useEffectR(() => {
    loadPatients();
  }, [loadPatients]);

  useEffectR(() => {
    if (!isQuickWlpMode && !initialPatientId && !initialCustomerId) setSelectedPatientKey("");
  }, [initialCustomerId, initialPatientId, isQuickWlpMode]);

  useEffectR(() => {
    if (!patient) return;
    setTrackKey(patient.trackKey);
    setProductCatalogKey(patient.trackKey);
    setCart([]);
    setAmendPrefilled(false);
    setAmendReason("");
    setAutoNeedlesDismissed(false);
    setQuery("");
    setOrderMode(initialOrderMode === "lab" ? "lab" : "medication");
    setSelectedLabPackageId("");
    setSelectedLabBiomarkerIds([]);
    setLabQuery("");
    setCompletion(null);
    setClinicalProfileOpen(false);
    setClinicalBlockerFields([]);
    labIdempotencyKey.current = "";
  // Loading the directory must not erase a draft for the same clinical member.
  }, [initialOrderMode, patient?.id, patient?.customerId, patient?.trackKey]);

  useEffectR(() => {
    if (!patient || orderMode !== "lab") return undefined;
    let cancelled = false;
    setLabCatalogLoading(true);
    setError("");
    const loadCatalog = async () => {
      if (!LAB_CATALOG_API_BASE) {
        const params = new URLSearchParams({ doctor_id: patient.doctorId || DOCTOR_ID, limit: "500", offset: "0" });
        return fetchJson(`${API_BASE}/doctor/lab/catalog?${params.toString()}`);
      }
      const baseParams = {
        seller_id: LAB_CATALOG_SELLER_ID,
        view: "full",
        limit: "500",
        offset: "0",
      };
      const [packagesPayload, biomarkersPayload] = await Promise.all([
        fetchJson(`${LAB_CATALOG_API_BASE}/verticals/laboratory/products?${new URLSearchParams({ ...baseParams, product_type: "PACKAGE" }).toString()}`),
        fetchJson(`${LAB_CATALOG_API_BASE}/verticals/laboratory/products?${new URLSearchParams({ ...baseParams, product_type: "ADDON" }).toString()}`),
      ]);
      const biomarkers = (Array.isArray(biomarkersPayload.products) ? biomarkersPayload.products : []).map(mapDevLabBiomarker);
      const biomarkersByName = new Map();
      for (const biomarker of biomarkers) {
        biomarkersByName.set(labCatalogNameKey(biomarker.name), biomarker);
        biomarkersByName.set(labCatalogNameKey(biomarker.biomarker_name), biomarker);
      }
      return {
        packages: (Array.isArray(packagesPayload.products) ? packagesPayload.products : []).map((item) => mapDevLabPackage(item, biomarkersByName)),
        biomarkers,
      };
    };
    loadCatalog()
      .then((data) => {
        if (cancelled) return;
        setLabPackages(Array.isArray(data.packages) ? data.packages : []);
        setLabBiomarkers(Array.isArray(data.biomarkers) ? data.biomarkers : []);
      })
      .catch((err) => {
        if (!cancelled) {
          setLabPackages([]);
          setLabBiomarkers([]);
          setError(errorCopy(err.message, err.payload) || "Could not load the lab catalog.");
        }
      })
      .finally(() => {
        if (!cancelled) setLabCatalogLoading(false);
      });
    return () => { cancelled = true; };
  }, [orderMode, patient?.doctorId, patient?.key]);

  useEffectR(() => {
    let cancelled = false;
    if (!patient || isQuickWlpMode || !patient.id) {
      setPatientChart(null);
      setPatientChartError("");
      setPatientChartLoading(false);
      return () => { cancelled = true; };
    }
    setPatientChartLoading(true);
    setPatientChartError("");
    fetchJson(`${API_BASE}/doctor/patients/${encodeURIComponent(patient.id)}/chart?doctor_id=${DOCTOR_ID}`)
      .then((data) => {
        if (!cancelled) {
          const nextChart = data.chart || data;
          setPatientChart(nextChart);
          setClinicalBlockerFields(incompleteClinicalFields(nextChart));
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setPatientChart(null);
          setPatientChartError(err.message || "Could not load patient chart.");
        }
      })
      .finally(() => {
        if (!cancelled) setPatientChartLoading(false);
      });
    return () => { cancelled = true; };
  }, [isQuickWlpMode, patient?.id, patient?.key]);

  useEffectR(() => {
    setRefillContext(null);
    setRefillContextError("");
    if (!initialRefillRequestId) {
      setRefillContext(null);
      setRefillContextLoading(false);
      return undefined;
    }
    let cancelled = false;
    setRefillContextLoading(true);
    const params = new URLSearchParams({ doctor_id: DOCTOR_ID });
    fetchJson(`${API_BASE}/doctor/rx/refill-requests/${encodeURIComponent(initialRefillRequestId)}?${params.toString()}`)
      .then((data) => {
        if (cancelled) return;
        const match = data.refill_request;
        if (!match || match.refill_request_id !== initialRefillRequestId
          || (initialPatientId && match.patient_id !== initialPatientId)
          || (initialCustomerId && match.customer_id !== initialCustomerId)) throw new Error("Refill context does not match this patient. Reopen the request from the inbox.");
        setRefillContext(refillReviewContext(match));
      })
      .catch((err) => {
        if (!cancelled) setRefillContextError(err.message || "Could not load refill context. Please try again before prescribing.");
      })
      .finally(() => {
        if (!cancelled) setRefillContextLoading(false);
      });
    return () => { cancelled = true; };
  }, [initialRefillRequestId, initialPatientId, initialCustomerId, refillContextRetry]);

  useEffectR(() => {
    setAmendPrefilled(false);
    setAmendReason("");
  }, [initialAmendId]);

  // Keep checking selected supplements even when the doctor returns to another tab.
  useEffectR(() => {
    setFormulary(null);
    if (!formularyUrl) return;
    let stopped = false;
    let busy = false;
    const reload = async () => {
      if (stopped || busy || document.hidden) return;
      busy = true;
      setFormulary(previous => previous?.error ? { ...previous, retrying: true } : previous);
      try {
        const next = await fetchBHealth(fetchJson, formularyUrl);
        if (!stopped) setFormulary({ url: formularyUrl, ...next });
      } catch (err) {
        if (!stopped) setFormulary(previous => ({ url: formularyUrl, ...failedBHealth(previous, err) }));
      } finally {
        busy = false;
      }
    };
    refreshFormulary.current = reload;
    reload();
    const timer = setInterval(reload, 15000);
    window.addEventListener("focus", reload);
    document.addEventListener("visibilitychange", reload);
    return () => {
      stopped = true;
      refreshFormulary.current = null;
      clearInterval(timer);
      window.removeEventListener("focus", reload);
      document.removeEventListener("visibilitychange", reload);
    };
  }, [formularyUrl]);
  useEffectR(() => {
    if(productCatalogKey===BH.key){setProducts([]);return;}
    let cancelled = false;
    const loadProducts = async () => {
      setProductsLoading(true);
      setError("");
      try {
        if (isQuickWlpMode) {
          const params = new URLSearchParams({
            doctor_id: patient.doctorId || quickWlpDoctorId,
            seller_id: quickWlpSellerId,
            catalog: productCatalogKey,
            limit: "100",
            offset: "0",
          });
          if (query.trim()) params.set("q", query.trim());
          const data = await fetchJson(`${API_BASE}/doctor/quickwlp/products?${params.toString()}`);
          if (!cancelled) setProducts((data.products || []).filter(p=>!p.product_id?.startsWith("bh-")).map(normalizeProductIdentity));
        } else if (productCatalogKey === SUPPLEMENTS_CATALOG.key) {
          const products = await loadDoctorSupplementProducts({
            fetchJson, apiBase: API_BASE, doctorId: DOCTOR_ID,
            sellerId: SUPPLEMENT_SELLER_ID, query,
          });
          if (!cancelled) setProducts(products.map(mapSupplementProduct).map(normalizeProductIdentity));
        } else {
          const params = new URLSearchParams({
            doctor_id: DOCTOR_ID,
            limit: "100",
            offset: "0",
          });
          if (query.trim()) params.set("q", query.trim());
          const data = await fetchJson(`${API_BASE}/doctor/rx/tracks/${trackKey}/prescribable-products?${params.toString()}`);
          const category = productCatalogKey === "peptides" ? "PEPTIDE" : "WEIGHT_LOSS";
          if (!cancelled) setProducts((data.products || [])
            .filter((product) => [category, "MEDICATION"].includes(String(product.attributes_json?.category || product.attributes_json?.product_category || product.category || "").toUpperCase()))
            .map(normalizeProductIdentity));
        }
      } catch (err) {
        if (!cancelled) {
          setProducts([]);
          setError(errorCopy(err.message, err.payload) || "Could not load prescribable products.");
        }
      } finally {
        if (!cancelled) setProductsLoading(false);
      }
    };
    if (patient && orderMode === "medication") loadProducts();
    else {
      setProducts([]);
      setProductsLoading(false);
    }
    return () => { cancelled = true; };
  }, [isQuickWlpMode, orderMode, patient, productCatalogKey, query, quickWlpDoctorId, quickWlpSellerId, trackKey]);

  const visibleProducts = useMemoR(() => {
    return products
      .map((product) => ({ ...product, details: productDetails(product, productCatalogKey) }));
  }, [products, productCatalogKey]);

  useEffectR(() => {
    if (!patient || !isAmendMode || amendPrefilled || !visibleProducts.length) return undefined;
    let cancelled = false;

    const prefillAmendment = async () => {
      let currentNeedlesProduct = needlesProduct;
      const needsNeedlesPrice = amendItems.some((item) => String(item?.product_id || item?.productId || "") === NEEDLES_PRODUCT_ID);
      if (needsNeedlesPrice && !currentNeedlesProduct) {
        try {
          currentNeedlesProduct = await fetchNeedlesCatalogProduct(isQuickWlpMode ? quickWlpSellerId : SUPPLEMENT_SELLER_ID);
          if (!cancelled) setNeedlesProduct(currentNeedlesProduct);
        } catch {
          currentNeedlesProduct = null;
        }
      }
      if (cancelled) return;

      const byId = new Map(visibleProducts.map((product) => [product.product_id, product]));
      if (currentNeedlesProduct) byId.set(currentNeedlesProduct.product_id, currentNeedlesProduct);
      const nextCart = amendItems
        .map((item) => {
          const productId = item.product_id || item.productId;
          if (!productId) return null;
          const product = byId.get(productId);
          const catalogKey = productId.startsWith("bh-")?BH.key:item.catalogKey || (productId === NEEDLES_PRODUCT_ID ? NEEDLES_CATALOG.key : productCatalogKey || patient.trackKey);
          const currentPrice = priceFils(product?.price_fils) ?? priceFils(item.price_fils);
          const details = product?.details || {
            price: currentPrice === undefined ? "" : formatPrice(currentPrice),
            category: "",
            strength: "",
            frequency: "",
            packSize: "",
            instructions: item.doctor_instructions || item.doctorInstructions || "Use as directed by your DarDoc physician.",
          };
          return {
            id: `${catalogKey}:${productId}`,
            product_id: productId,
            need_id:item.need_id,formulary_version:item.formulary_version,
            vertical_id: product?.vertical_id || item.vertical_id || "",
            name: product?.name || item.name || item.product_name || "Medication",
            price_fils: currentPrice,
            quantity: Math.max(1, Number(item.quantity || 1)),
            doctor_instructions: item.doctor_instructions || item.doctorInstructions || details.instructions,
            details,
            catalogKey,
          };
        })
        .filter(Boolean);
      setCart(nextCart);
      setAmendPrefilled(true);
    };

    prefillAmendment();
    return () => { cancelled = true; };
  }, [amendItems, amendPrefilled, isAmendMode, isQuickWlpMode, needlesProduct, patient, productCatalogKey, quickWlpSellerId, visibleProducts]);

  const cartTotal = cart.reduce((sum, item) => sum + ((item.price_fils || 0) * item.quantity), 0);

  const chooseTrack = (nextTrack) => {
    setPatientTrackFilter(nextTrack);
    setSelectedPatientKey("");
    setCart([]);
    setAutoNeedlesDismissed(false);
  };

  const chooseProductCatalog = (nextCatalogKey) => {
    setProductCatalogKey(nextCatalogKey);
    setQuery("");
  };

  const loadNeedlesProduct = React.useCallback(async () => {
    if (needlesProduct) return needlesProduct;
    const productWithDetails = await fetchNeedlesCatalogProduct(isQuickWlpMode ? quickWlpSellerId : SUPPLEMENT_SELLER_ID);
    setNeedlesProduct(productWithDetails);
    return productWithDetails;
  }, [isQuickWlpMode, needlesProduct, quickWlpSellerId]);

  const addProductToCart = async (product) => {
    const quantityLimit = productQuantityLimit(product, productCatalogKey);
    if (quantityLimit <= 0) {
      setError(`${product.name} is out of stock.`);
      return;
    }
    let nextNeedlesProduct = needlesProduct;
    if (isMounjaroProduct(product) && !autoNeedlesDismissed && !nextNeedlesProduct) {
      try {
        nextNeedlesProduct = await loadNeedlesProduct();
      } catch {
        setError("Could not load the needles product.");
        return;
      }
    }
    const item = {
      id: `${productCatalogKey}:${product.product_id}`,
      need_id:product.need_id,formulary_version:product.formulary_version,
      product_id: product.product_id,
      vertical_id: product.vertical_id,
      name: product.name,
      price_fils: product.price_fils,
      quantity: 1,
      doctor_instructions: product.details.instructions,
      details: product.details,
      catalogKey: productCatalogKey,
    };
    setCart((current) => {
      if (current.some((entry) => entry.product_id === item.product_id)) return current;
      return syncAutoNeedles([...current, item], nextNeedlesProduct, autoNeedlesDismissed);
    });
  };

  const changeProductQuantity = (id, delta, quantityLimit) => {
    setCart((current) => {
      const item = current.find((entry) => entry.id === id);
      if (!item) return current;
      const nextQuantity = item.quantity + delta;
      const nextItems = nextQuantity < 1
        ? current.filter((entry) => entry.id !== id)
        : current.map((entry) => entry.id === id
          ? { ...entry, quantity: Math.min(quantityLimit, nextQuantity) }
          : entry);
      const hasMounjaro = requiredNeedlesQuantity(nextItems) > 0;
      if (!hasMounjaro && autoNeedlesDismissed) setAutoNeedlesDismissed(false);
      return syncAutoNeedles(nextItems, needlesProduct, hasMounjaro ? autoNeedlesDismissed : false);
    });
  };

  const removeCart = (id) => {
    if (id === AUTO_NEEDLES_CART_ID) {
      setAutoNeedlesDismissed(true);
      setCart((current) => current.filter((item) => item.id !== id));
      return;
    }

    setCart((current) => {
      const nextItems = current.filter((item) => item.id !== id);
      const hasMounjaro = requiredNeedlesQuantity(nextItems) > 0;
      if (!hasMounjaro && autoNeedlesDismissed) setAutoNeedlesDismissed(false);
      return syncAutoNeedles(nextItems, needlesProduct, hasMounjaro ? autoNeedlesDismissed : false);
    });
  };

  const selectedLabPackage = labPackages.find((item) => item.product_id === selectedLabPackageId) || null;
  const includedLabBiomarkerIds = new Set((selectedLabPackage?.included_biomarkers || []).map((item) => item.product_id));
  const selectedLabBiomarkers = labBiomarkers.filter((item) => selectedLabBiomarkerIds.includes(item.product_id));
  const additionalLabBiomarkers = selectedLabBiomarkers.filter((item) => !includedLabBiomarkerIds.has(item.product_id));
  const visibleLabCatalog = useMemoR(() => {
    const normalized = labCatalogNameKey(labQuery);
    return [
      ...labPackages.map((item) => ({ ...item, labProductType: "package" })),
      ...labBiomarkers.map((item) => ({ ...item, labProductType: "biomarker" })),
    ].filter((item) => {
      if (!normalized) return true;
      const searchable = [
        item.name,
        item.sample_type,
        ...(item.included_biomarkers || []).map((biomarker) => biomarker.name),
      ].filter(Boolean).join(" ");
      return labCatalogNameKey(searchable).includes(normalized);
    });
  }, [labBiomarkers, labPackages, labQuery]);
  const labTotalFils = Number(selectedLabPackage?.price_fils || 0)
    + additionalLabBiomarkers.reduce((sum, item) => sum + Number(item.price_fils || 0), 0);
  const canSubmitLab = Boolean(
    labContextReady
      && (selectedLabPackageId || selectedLabBiomarkerIds.length)
      && !labSubmitting
  );

  const resetLabIdempotency = () => {
    labIdempotencyKey.current = "";
  };

  const chooseLabPackage = (productId) => {
    const nextProductId = selectedLabPackageId === productId ? "" : productId;
    setSelectedLabPackageId(nextProductId);
    if (nextProductId) {
      const nextPackage = labPackages.find((item) => item.product_id === nextProductId);
      const nextIncludedIds = new Set((nextPackage?.included_biomarkers || []).map((item) => item.product_id));
      setSelectedLabBiomarkerIds((current) => current.filter((item) => !nextIncludedIds.has(item)));
    }
    resetLabIdempotency();
  };

  const toggleLabBiomarker = (productId) => {
    setSelectedLabBiomarkerIds((current) => current.includes(productId)
      ? current.filter((item) => item !== productId)
      : [...current, productId]);
    resetLabIdempotency();
  };

  const submitLabRequest = async () => {
    if (!patient || !canSubmitLab) return;
    if (!labIdempotencyKey.current) labIdempotencyKey.current = `doctor-lab:${crypto.randomUUID()}`;
    setLabSubmitting(true);
    setError("");
    setSentToast("");
    try {
      const data = await fetchJson(`${API_BASE}/doctor/patients/${encodeURIComponent(labPatientId)}/lab-requests`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": labIdempotencyKey.current,
        },
        body: JSON.stringify({
          doctor_id: patient.doctorId || DOCTOR_ID,
          customer_id: patient.customerId,
          consultation_source: labConsultationSource,
          consultation_id: labConsultationId,
          track_key: patient.trackKey,
          package_product_id: selectedLabPackageId || null,
          biomarker_product_ids: selectedLabBiomarkerIds,
          doctor_note: null,
        }),
      });
      const selectedNames = [selectedLabPackage?.name, ...additionalLabBiomarkers.map((item) => item.name)].filter(Boolean).join(", ");
      setCompletion({
        title: "Lab booking link sent",
        patient: patient.name,
        items: selectedNames,
        total: formatPrice(labTotalFils),
        at: formatDateTime(data.lab_request?.created_at || new Date().toISOString()),
        itemLabel: "Tests",
        next: "The patient receives a booking link. Results will arrive in the Clinical Inbox.",
      });
      setSentToast(data.replayed ? "Lab booking link already sent" : "Lab booking link sent");
      setTimeout(() => setSentToast(""), 2600);
      if (onSent) onSent();
    } catch (err) {
      setError(errorCopy(err.message, err.payload) || "Could not prescribe these lab tests.");
    } finally {
      setLabSubmitting(false);
    }
  };

  const publishPrescription = async () => {
    if (!canPublish) return;
    // A sleeping browser can miss the polling interval. Require a fresh check and a new click.
    if (includesBH && Date.now() - catalogue.checkedAt > 30000) {
      setFormulary(previous => ({ ...previous, error: "Refreshing B. Health stock. Review your selection before issuing." }));
      refreshFormulary.current?.();
      return;
    }
    setPublishing(true);
    setError("");
    setSentToast("");
    try {
      const items = prescriptionItems(cart);
      const endpoint = isAmendMode && amendSource === "doctor_prescription"
        ? `${API_BASE}/doctor/prescriptions/${encodeURIComponent(initialAmendId)}/amend`
        : isQuickWlpMode
        ? isAmendMode
          ? `${API_BASE}/doctor/quickwlp/prescriptions/${encodeURIComponent(initialAmendId)}/amend`
          : `${API_BASE}/doctor/quickwlp/requests/${encodeURIComponent(patient.id)}/prescriptions`
        : initialRefillRequestId
          ? `${API_BASE}/doctor/rx/refill-requests/${encodeURIComponent(initialRefillRequestId)}/prescriptions`
          : isAmendMode
            ? `${API_BASE}/doctor/rx/care-plans/${encodeURIComponent(initialAmendId)}/amend`
            : `${API_BASE}/doctor/patients/${patient.id}/rx/tracks/${trackKey}/prescriptions`;
      const payload = isAmendMode && amendSource === "doctor_prescription"
        ? {doctor_id: DOCTOR_ID, reason: amendReason.trim(), items}
        : isQuickWlpMode
        ? {
          doctor_id: patient.doctorId || quickWlpDoctorId,
          seller_id: quickWlpSellerId,
          ...(!isAmendMode && initialConsultationId ? { consultation_id: initialConsultationId } : {}),
          items,
          ...(isAmendMode ? { reason: amendReason.trim() } : {}),
        }
        : {
          doctor_id: DOCTOR_ID,
          customer_id: patient.customerId,
          title: `${activeTrack.label} Rx plan`,
          summary: activeTrack.summary,
          items,
          ...(isAmendMode ? { reason: amendReason.trim() } : {}),
        };
      // An expired membership must not route a clinician's follow-up into care-plan eligibility.
      if (!isQuickWlpMode && !initialRefillRequestId && !isAmendMode && (
        initialPrescriptionMode === "direct" || !initialConsultationId || (patientChart?.program?.subscription_status || patient.subscriptionStatus) === "EXPIRED"
      )) {
        payload.issue_mode = "DIRECT";
        payload.reason = amendReason.trim();
        const request = JSON.stringify({ endpoint, payload });
        if (prescriptionAttempt.current?.request !== request) {
          prescriptionAttempt.current = { request, key: crypto.randomUUID() };
        }
        payload.idempotency_key = prescriptionAttempt.current.key;
      }
      const data = await fetchJson(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const issuedItems = cart.map(issuedItemLabel).join(", ");
      setCompletion({
        title: workflowCopy.success,
        patient: patient.name,
        items: issuedItems || "Prescription issued",
        lines: cart.map(({ product_id, name, quantity }) => ({ product_id, name, quantity })),
        total: formatPrice(cartTotal),
        at: formatDateTime(data.prescription?.issued_at || data.prescription?.created_at || new Date().toISOString()),
      });
      setCart([]);
      setAutoNeedlesDismissed(false);
      const quickWlpExpiry = formatDateTime(data.prescription?.checkout_expires_at);
      setSentToast(
        isAmendMode
          ? workflowCopy.success
          : isQuickWlpMode
          ? quickWlpExpiry
            ? `${workflowCopy.success} · checkout expires ${quickWlpExpiry}`
            : workflowCopy.success
          : workflowCopy.success
      );
      setTimeout(() => setSentToast(""), 2600);
      if (onSent) onSent();
    } catch (err) {
      if (err.message === "rx_clinical_details_incomplete") {
        const backendFields = listItems(err.payload?.missing_fields);
        setClinicalBlockerFields(backendFields.length ? backendFields : ["medical_conditions"]);
      }
      setError(errorCopy(err.message, err.payload));
    } finally {
      setPublishing(false);
    }
  };

  return (
    <>
      <header className="rx-v2-page-head">
        <div className="rx-v2-title-copy">
          <div className="rx-v2-breadcrumb">
            {patient
              ? `${originLabel || "Clinical workspace"} / ${workflowCopy.typeLabel} / ${patient.name}`
              : `${originLabel || "Clinical workspace"} / ${workflowCopy.typeLabel}`}
          </div>
          <h1>{workflowCopy.title}</h1>
        </div>
        {onBack ? <button type="button" className="btn-ghost rx-back-origin" onClick={onBack}>← Back to {originLabel || "workspace"}</button> : null}
      </header>
      {completion ? (
        <div className="rx-completion-page">
          <PrescriptionCompletion completion={completion} onBack={onBack} originLabel={originLabel} />
        </div>
      ) : (
      <div className="rx-layout">
        <div className="rx-main">
          <div className="rx-main-scroll dd-scroll">
            {isQuickWlpMode && <PatientDemographics
              key={isAmendMode ? initialPatientId : initialQuickWlpLeadId}
              patientId={isAmendMode ? initialPatientId : undefined}
              leadId={isAmendMode ? undefined : initialQuickWlpLeadId}
              doctorId={quickWlpDoctorId}
              onReady={setDemographicsReady}
              onSaved={() => setError("")}
            />}
            {hasClinicalBlocker ? (
              <div className="api-state rx-api-state rx-clinical-blocker" role="alert">
                <span>
                  <strong>Clinical details need review</strong>
                  Complete {missingClinicalFields.map(clinicalFieldLabel).join(", ")} before issuing this prescription.
                </span>
                <button type="button" className="btn-primary" onClick={() => setClinicalProfileOpen(true)}>Update clinical profile</button>
              </div>
            ) : error ? (
              <div className="api-state rx-api-state">
                <span>{errorCopy(error)}</span>
                <button type="button" className="btn-ghost" onClick={loadPatients}>Retry</button>
              </div>
            ) : null}

            {!patient && contextualRxMode ? (
              <div className="rx-context-empty">
                <div className="rx-context-empty-icon">{I.pill}</div>
                <h3>Prescription not ready for this patient</h3>
                <p>
                  This button was opened from a patient context, but this patient is not ready for prescription issue yet.
                  Open a member's chart or select a member to issue a prescription.
                </p>
                <button type="button" className="btn-ghost" onClick={loadPatients}>Check again</button>
              </div>
            ) : !patient ? (
              <>
                <div className="section-hdr"><div className="label">Patients ready for prescription</div></div>
                <div className="rx-track-tabs">
                  <button className={patientTrackFilter === ALL_TRACK ? "active" : ""} onClick={() => chooseTrack(ALL_TRACK)}>All</button>
                  {TRACKS.map((track) => (
                    <button key={track.key} className={patientTrackFilter === track.key ? "active" : ""} onClick={() => chooseTrack(track.key)}>
                      {track.label}
                    </button>
                  ))}
                </div>
                <div className="rx-search" style={{ marginTop: 18 }}>
                  <span className="rx-search-icon">{I.search}</span>
                  <input
                    className="rx-search-input"
                    value={patientQuery}
                    onChange={(event) => {
                      setPatientQuery(event.target.value);
                      setSelectedPatientKey("");
                    }}
                    placeholder="Search members"
                  />
                </div>

                <div className="rx-patient-list">
                  {patientsLoading ? (
                    <div className="patient-loading"><div /><div /><div /></div>
                  ) : patients.length ? patients.map((item) => {
                    const track = TRACKS.find((entry) => entry.key === item.trackKey);
                    return (
                      <button key={item.key} className="rx-patient-row" onClick={() => setSelectedPatientKey(item.key)}>
                        <Avatar initials={item.initials} name={item.name} size="md" />
                        <div>
                          <div className="nm">{item.name}</div>
                          <div className="ds">
                            {[item.age, item.sex, track?.label, item.subscriptionStatus ? titleCase(item.subscriptionStatus) : null].filter(Boolean).join(" · ")}
                          </div>
                        </div>
                        <div className="tm">
                          <span>{item.latestCompletedAt ? "Last consultation" : "Member"}</span>
                          <strong>{formatDateTime(item.latestCompletedAt)}</strong>
                        </div>
                      </button>
                    );
                  }) : (
                    <div className="empty-state rx-product-empty">No patients are ready for prescription issue.</div>
                  )}
                </div>
              </>
            ) : (
              <>
                <div className="rx-patient-card">
                  <Avatar initials={patient.initials} name={patient.name} size="lg" />
                  <div>
                    <div className="nm">{patient.name}</div>
                    <div className="me">
                      {isQuickWlpMode
                        ? [patient.phone, patient.email, activeTrack.label, "Quick Consult"].filter(Boolean).join(" · ")
                        : [patient.phone, patient.age ? `${patient.age}y` : "", patient.sex, activeTrack.label].filter(Boolean).join(" · ")}
                    </div>
                  </div>
                  {!isQuickWlpMode && (workflowMode === "refill" || patient.latestCompletedAt) ? <time>{workflowMode === "refill" ? "Refill request" : "Last consultation"}{patient.latestCompletedAt ? ` · ${formatDateTime(patient.latestCompletedAt)}` : ""}</time> : null}
                  {!isQuickWlpMode && !contextualRxMode && <button className="btn-ghost rx-change-patient" onClick={() => setSelectedPatientKey("")}>Change patient</button>}
                </div>

                {!isQuickWlpMode && !hasClinicalBlocker ? (
                  <div className="rx-prescribe-context">
                    <ClinicalContextBanner
                      allergies={patientChart?.clinical?.allergies}
                      conditions={patientChart?.clinical?.conditions}
                      pregnancyStatus={patientChart?.clinical?.assessment?.basic?.pregnancy_status}
                      label="Safety"
                      always
                    />
                  </div>
                ) : null}

                {workflowMode === "refill" ? <RefillReviewContext context={refillContext} loading={refillContextLoading} error={refillContextError} onRetry={() => setRefillContextRetry(value => value + 1)} /> : null}

                {isAmendMode && <AmendmentOriginalPrescription items={amendItems} status={chartAmendPrescription?.checkout_status || chartAmendPrescription?.status} />}

                {!isAmendMode && (
                  <div className="rx-order-mode" aria-label="Prescription type">
                    <button aria-pressed={orderMode === "medication"} className={orderMode === "medication" ? "active" : ""} onClick={() => setOrderMode("medication")}>Medication & supplements</button>
                    <button aria-pressed={orderMode === "lab"} className={orderMode === "lab" ? "active" : ""} onClick={() => setOrderMode("lab")}>Lab tests</button>
                  </div>
                )}

                {orderMode === "lab" && !isAmendMode ? (
                  <>
                    <div className="rx-catalog-toolbar">
                      <div className="rx-search">
                        <span className="rx-search-icon">{I.search}</span>
                        <input
                          className="rx-search-input"
                          value={labQuery}
                          onChange={(event) => setLabQuery(event.target.value)}
                          placeholder="Search packages and biomarkers"
                        />
                      </div>
                    </div>
                    {labCatalogLoading ? (
                      <div className="patient-loading"><div /><div /><div /></div>
                    ) : visibleLabCatalog.length ? (
                      <div className="rx-product-list rx-lab-catalog-list">
                        {visibleLabCatalog.map((item) => {
                          const isPackage = item.labProductType === "package";
                          const selected = isPackage
                            ? selectedLabPackageId === item.product_id
                            : selectedLabBiomarkerIds.includes(item.product_id);
                          const included = !isPackage && includedLabBiomarkerIds.has(item.product_id);
                          const detail = [item.sample_type, labTatLabel(item), item.fasting_required ? "Fasting required" : ""].filter(Boolean).join(" · ");
                          const includedNames = isPackage
                            ? (item.included_biomarkers || []).map((biomarker) => biomarker.name).join(", ")
                            : "";
                          const remove = () => isPackage ? chooseLabPackage(item.product_id) : toggleLabBiomarker(item.product_id);
                          const add = () => isPackage ? chooseLabPackage(item.product_id) : toggleLabBiomarker(item.product_id);
                          return (
                            <div
                              className={`rx-product-row${selected ? " selected" : ""}${included ? " included" : ""}`}
                              key={`${item.labProductType}:${item.product_id}`}
                            >
                              <div>
                                <div className="nm">{item.name}</div>
                                <div className="ds">{detail}</div>
                                {includedNames ? <div className="rx-product-included">Includes {includedNames}</div> : null}
                                {included ? <div className="rx-product-included">Already included in a selected package</div> : null}
                              </div>
                              <div className="rx-product-price">{formatPrice(item.price_fils)}</div>
                              {selected ? (
                                <span className="rx-product-qty">
                                  <button type="button" onClick={remove} aria-label={`Remove ${item.name}`}>{I.minus}</button>
                                  <span>1</span>
                                  <button type="button" disabled aria-label={`${item.name} quantity is fixed at one`}>{I.plus}</button>
                                </span>
                              ) : included ? null : (
                                <button className="rx-product-add" onClick={add}>Add</button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="empty-state rx-product-empty">No packages or biomarkers match this search.</div>
                    )}
                  </>
                ) : (
                  <>
                <div className="rx-catalog-toolbar">
                  <div className="rx-search">
                    <span className="rx-search-icon">{I.search}</span>
                    <input
                      className="rx-search-input"
                      value={query}
                      onChange={(event) => setQuery(event.target.value)}
                      placeholder={productCatalogKey === BH.key ? "Search products or ingredients" : `Search ${activeProductCatalog.label.toLowerCase()} products`}
                    />
                  </div>
                  <div className="rx-track-tabs rx-product-source-tabs">
                  {productCatalogs.map((catalog) => (
                    <button
                      key={catalog.key}
                      className={productCatalogKey === catalog.key ? "active" : ""}
                      onClick={() => chooseProductCatalog(catalog.key)}
                    >
                      {catalog.label}
                    </button>
                  ))}
                  </div>
                </div>

                <div className="rx-product-list">
                  {productCatalogKey === BH.key ? (
                    <BHealthPicker data={catalogue.data} error={catalogue.error} retrying={catalogue.retrying}
                      retry={() => refreshFormulary.current?.()} query={query} cart={cart}
                      add={addProductToCart} change={changeProductQuantity} formatPrice={formatPrice} />
                  ) : productsLoading ? (
                    <div className="patient-loading"><div /><div /><div /></div>
                  ) : visibleProducts.length ? visibleProducts.map((product) => {
                    const stockLabel = productStockLabel(product, productCatalogKey);
                    const outOfStock = isOutOfStock(product, productCatalogKey);
                    const cartItem = cart.find((item) => item.product_id === product.product_id);
                    const quantityLimit = productQuantityLimit(product, productCatalogKey);
                    return (
                      <div
                        key={product.product_id}
                        className={`rx-product-row${outOfStock ? " out-of-stock" : ""}${cartItem ? " selected" : ""}`}
                      >
                        <div>
                          <div className="nm">{product.name}</div>
                          <div className="ds">
                            {[product.details.strength, product.details.frequency, product.details.packSize, stockLabel].filter(Boolean).join(" · ")}
                          </div>
                        </div>
                        <div className="rx-product-price">{outOfStock ? "Out of stock" : product.details.price}</div>
                        {!outOfStock && !cartItem ? (
                          <button className="rx-product-add" onClick={() => addProductToCart(product)}>Add</button>
                        ) : cartItem ? (
                          <span className="rx-product-qty">
                            <button
                              type="button"
                              onClick={() => changeProductQuantity(cartItem.id, -1, quantityLimit)}
                              aria-label={`Decrease ${product.name} quantity`}
                            >
                              {I.minus}
                            </button>
                            <span>{cartItem.quantity}</span>
                            <button
                              type="button"
                              onClick={() => changeProductQuantity(cartItem.id, 1, quantityLimit)}
                              disabled={cartItem.quantity >= quantityLimit}
                              aria-label={`Increase ${product.name} quantity`}
                            >
                              {I.plus}
                            </button>
                          </span>
                        ) : null}
                      </div>
                    );
                  }) : (
                    <div className="empty-state rx-product-empty">No products found in this catalog.</div>
                  )}
                </div>
                  </>
                )}
              </>
            )}
          </div>

        </div>

        <div className="rx-side dd-scroll">
          {isAmendMode ? (
            <AmendmentReviewPanel
              patient={patient}
              amendItems={amendItems}
              amendStatus={chartAmendPrescription?.checkout_status || chartAmendPrescription?.status}
              cart={cart}
              cartTotal={cartTotal}
              amendReason={amendReason}
              setAmendReason={setAmendReason}
              updateCartInstructions={(id,value) => setCart(current => current.map(item => item.id === id ? {...item,doctor_instructions:value} : item))}
              removeCart={removeCart}
              hasUnpricedCartItems={hasUnpricedCartItems}
              supplementIssue={supplementIssue}
              canPublish={canPublish}
              publishPrescription={publishPrescription}
              publishing={publishing}
              I={I}
            />
          ) : orderMode === "lab" ? (
            <>
              <div className="section-hdr"><div className="label">{workflowCopy.reviewTitle}</div></div>
              <ReviewChecklist
                patient={patient}
                isQuickWlpMode={isQuickWlpMode}
                typeLabel={workflowCopy.typeLabel}
                sellerName={quickWlpSellerName}
                promoCode={quickWlpPromoCode}
                originLabel={originLabel}
              />

              {!labContextReady && patient ? (
                <div className="api-state rx-api-state">
                  This consultation is missing a linked member or completed consultation ID, so a lab request cannot be issued safely.
                </div>
              ) : null}

              <div className="section-hdr rx-selected-items-title"><div className="label">Selected items</div></div>
              <div className="rx-cart rx-lab-review-list">
                {!selectedLabPackage && !selectedLabBiomarkers.length ? (
                  <div className="empty">Nothing selected yet. Add items from the catalog.</div>
                ) : (
                  <>
                    {selectedLabPackage ? (
                      <div className="rx-cart-item">
                        <button className="x rx-cart-remove" onClick={() => chooseLabPackage(selectedLabPackage.product_id)} aria-label={`Remove ${selectedLabPackage.name}`}>{I.x}</button>
                        <div className="nm">{selectedLabPackage.name}</div>
                        <div className="rx-lab-review-meta">
                          <span>{[selectedLabPackage.sample_type, labTatLabel(selectedLabPackage)].filter(Boolean).join(" · ")}</span>
                          <span>{formatPrice(selectedLabPackage.price_fils)}</span>
                        </div>
                        <div className="ds">Includes {(selectedLabPackage.included_biomarkers || []).map((item) => item.name).join(", ")}</div>
                      </div>
                    ) : null}
                    {selectedLabBiomarkers.map((item) => (
                      <div className="rx-cart-item" key={item.product_id}>
                        <button className="x rx-cart-remove" onClick={() => toggleLabBiomarker(item.product_id)} aria-label={`Remove ${item.name}`}>{I.x}</button>
                        <div className="nm">{item.name}</div>
                        <div className="rx-lab-review-meta">
                          <span>{[item.sample_type, labTatLabel(item)].filter(Boolean).join(" · ")}</span>
                          <span>{formatPrice(item.price_fils)}</span>
                        </div>
                      </div>
                    ))}
                    <div className="rx-summary"><span>Total</span><span>{formatPrice(labTotalFils)}</span></div>
                  </>
                )}
              </div>

              {!isQuickWlpMode ? (
                <PrescriptionSafetyPanel
                  loading={patientChartLoading}
                  chart={patientChart}
                  error={patientChartError}
                  eligible={patient?.canPrescribe}
                  refillMedicationContext={refillContext?.medicationContext}
                />
              ) : null}

              <div className="rx-issue-action">
                {!canSubmitLab && !labSubmitting ? (
                  <div className="rx-issue-note">
                    {labContextReady ? "Select at least one item to continue." : "A linked member and completed consultation are required."}
                  </div>
                ) : null}
                <button
                  className="dd-btn-block"
                  disabled={!canSubmitLab}
                  style={{ opacity: canSubmitLab ? 1 : 0.4, cursor: canSubmitLab ? "pointer" : "not-allowed" }}
                  onClick={submitLabRequest}
                >
                  {labSubmitting ? "Sending…" : "Send lab booking link"}
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="section-hdr"><div className="label">{workflowCopy.reviewTitle}</div></div>
              <ReviewChecklist
                patient={patient}
                isQuickWlpMode={isQuickWlpMode}
                typeLabel={workflowCopy.typeLabel}
                sellerName={quickWlpSellerName}
                promoCode={quickWlpPromoCode}
                originLabel={originLabel}
              />
              <div className="section-hdr rx-selected-items-title"><div className="label">Selected items</div></div>
              <div className="rx-cart">
                {!patient ? (
                  <div className="empty">{isQuickWlpMode ? "Quick WLP request not found." : "Choose a member to begin."}</div>
                ) : cart.length === 0 ? (
                  <div className="empty">Nothing selected yet. Add items from the catalog.</div>
                ) : cart.map((item) => (
                  <div key={item.id} className="rx-cart-item">
                    <BHealthPhoto item={item} />
                    <span className="x" onClick={() => removeCart(item.id)}>{I.x}</span>
                    <div className="nm">{item.name}</div>
                    <div className="rx-cart-meta">
                      <span>{cartItemCatalogLabel(item, activeTrack.label)}</span>
                      <span>Qty {item.quantity}</span>
                      <span>{cartItemPriceLabel(item)}</span>
                    </div>
                    <div className="ds">{item.doctor_instructions}</div>
                  </div>
                ))}
                {cart.length > 0 && (
                  <div className="rx-summary">
                    <span>{cart.length} item{cart.length === 1 ? "" : "s"}</span>
                    <span>{hasUnpricedCartItems ? "Price unavailable" : formatPrice(cartTotal)}</span>
                  </div>
                )}
              </div>

              {!isQuickWlpMode && (
                <PrescriptionSafetyPanel
                  loading={patientChartLoading}
                  chart={patientChart}
                  error={patientChartError}
                  eligible={patient?.canPrescribe}
                  refillMedicationContext={refillContext?.medicationContext}
                />
              )}

              <div className="rx-issue-action">
                {!canPublish && !publishing ? (
                  <div className="rx-issue-note">
                    {!refillContextReady
                      ? "Load the refill context before issuing."
                      : hasClinicalBlocker
                      ? "Update the clinical profile before issuing."
                      : cart.length === 0
                      ? "Select at least one item to continue."
                      : supplementIssue
                      ? supplementIssue
                      : hasUnpricedCartItems
                        ? "A current catalogue price is unavailable. Refresh before issuing."
                        : "Complete the required prescription details to continue."}
                  </div>
                ) : null}
                {requiresIssueReason && <label className="field-block">Reason for new prescription or added items
                  <textarea aria-label="Reason for new prescription or added items" maxLength={1000} value={amendReason} onChange={event => setAmendReason(event.target.value)} />
                  <small>No follow-up appointment is required. This reason is recorded in the patient file.</small>
                </label>}
                <button
                  className="dd-btn-block"
                  disabled={!canPublish}
                  style={{ opacity: canPublish ? 1 : 0.4, cursor: canPublish ? "pointer" : "not-allowed" }}
                  onClick={publishPrescription}
                >
                  {publishButtonLabel(workflowCopy, publishing)}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
      )}

      {clinicalProfileOpen && patientChart ? (
        <PrescriptionClinicalProfileModal
          chart={patientChart}
          onClose={() => setClinicalProfileOpen(false)}
          onSaved={(patientFile) => {
            setPatientChart(patientFile);
            setClinicalBlockerFields([]);
            setError("");
            setClinicalProfileOpen(false);
            setSentToast("Clinical profile updated. Review and issue the prescription.");
          }}
        />
      ) : null}

      <ActionToast message={sentToast} icon={I.check} />
    </>
  );
}

window.DD_PrescribeView = PrescribeView;
