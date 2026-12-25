import { quickConsultTrackLabel } from "../lib/quickConsultLabel.js";
import * as React from "react";
import { API_BASE, DOCTOR_ID } from "../config.js";
import { authFetch, fetchJson } from "../lib/authFetch.js";

/* global React */
const { useEffect: useEffectA, useMemo: useMemoA, useState: useStateA } = React;

function dubaiToday() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dubai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function formatScreenDate(date) {
  const [year, month, day] = date.split("-").map(Number);
  return new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    timeZone: "Asia/Dubai",
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

function formatDubaiClock(value) {
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Dubai",
  }).format(new Date(value));
}

function formatSectionDate(date) {
  const [year, month, day] = date.split("-").map(Number);
  return new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "Asia/Dubai",
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

function addDays(date, amount) {
  const [year, month, day] = date.split("-").map(Number);
  const next = new Date(Date.UTC(year, month - 1, day + amount));
  return next.toISOString().slice(0, 10);
}

function isCompletable(status) {
  return !["completed", "cancelled", "canceled", "no_show"].includes(String(status || "").toLowerCase());
}

function isClosedStatus(status) {
  return ["completed", "cancelled", "canceled", "no_show"].includes(String(status || "").toLowerCase());
}

function isCompletedStatus(status) {
  return String(status || "").toLowerCase() === "completed";
}

function blocksQuickWlpPrescription(status) {
  return ["cancelled", "canceled", "no_show"].includes(String(status || "").toLowerCase());
}

function toTitle(value) {
  return String(value || "")
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatDuration(minutes) {
  if (!minutes) return "0m";
  if (minutes < 60) return `${minutes}m`;
  const hours = minutes / 60;
  return Number.isInteger(hours) ? `${hours}h` : `${hours.toFixed(1)}h`;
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

function formatAedFromFils(value) {
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount <= 0) return "";
  return `AED ${(amount / 100).toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
}

function medicationOrderState(appointment) {
  const prescription = appointment?.workbench?.prescription || {};
  const fulfillment = appointment?.workbench?.fulfillment || {};
  const checkoutStatus = String(prescription.checkout_status || "").toUpperCase();
  if (fulfillment.delivered_at) return "Delivered";
  if (fulfillment.order_id && fulfillment.paid_at) return "Paid";
  if (fulfillment.order_id) return "Order created";
  if (prescription.status === "ISSUED") {
    if (checkoutStatus === "EXPIRED") return "Checkout expired";
    return "Payment pending";
  }
  return "Not started";
}

function medicationOrderAmount(appointment) {
  const prescription = appointment?.workbench?.prescription || {};
  const fulfillment = appointment?.workbench?.fulfillment || {};
  if (fulfillment.amount_fils) {
    return { label: "Paid amount", value: formatAedFromFils(fulfillment.amount_fils) };
  }
  if (prescription.amount_fils) {
    return { label: "Expected amount", value: formatAedFromFils(prescription.amount_fils) };
  }
  return { label: "Amount", value: "" };
}

function prescriptionIssued(appointment) {
  return appointment?.workbench?.prescription?.status === "ISSUED";
}

function consultationOutcome(appointment) {
  return String(appointment?.workbench?.consultation?.outcome || "").toUpperCase();
}

function closesConsultPrescriptionTask(outcome) {
  return [
    "PRESCRIPTION_ISSUED",
    "CONTINUE_EXISTING_TREATMENT",
    "NO_MEDICATION_NEEDED",
    "NOT_ELIGIBLE",
    "PATIENT_UNDECIDED",
    "OPS_FOLLOW_UP_NEEDED",
  ].includes(String(outcome || "").toUpperCase());
}

function consultationNeedsOutcome(appointment) {
  const consultation = appointment?.workbench?.consultation || {};
  return (
    isCompletedStatus(appointment?.status) &&
    !consultationOutcome(appointment)
  );
}

function consultationChecklist(appointment) {
  const workbench = appointment?.workbench || {};
  const consultation = workbench.consultation || {};
  const prescription = workbench.prescription || {};
  const fulfillment = workbench.fulfillment || {};
  const normalized = String(appointment?.status || consultation.status || "").toLowerCase();
  const noShow = normalized === "no_show" || String(consultation.status || "").toLowerCase() === "no_show";
  const cancelled = normalized === "cancelled" || normalized === "canceled";
  const completed = Boolean(consultation.completed_at) || normalized === "completed";
  const issued = prescription.status === "ISSUED";
  const needsOutcome = consultationNeedsOutcome(appointment);
  const outcome = consultationOutcome(appointment);
  const paid = Boolean(fulfillment.paid_at);
  const delivered = Boolean(fulfillment.delivered_at);

  return [
    {
      label: "Consultation",
      meta: noShow ? `No-show ${formatDateTime(consultation.no_show_at)}` : cancelled ? "Cancelled" : completed ? formatDateTime(consultation.completed_at) || "Completed" : appointment?.time ? `${appointment.time} · ${appointment.duration || 0} min` : "Scheduled",
      state: noShow || cancelled ? "risk" : completed ? "done" : "current"
    },
    {
      label: "Outcome",
      meta: outcome ? toTitle(outcome) : needsOutcome ? "Record the clinical decision" : "After the consultation",
      state: outcome ? "done" : needsOutcome ? "current" : "pending"
    },
    {
      label: "Prescription",
      meta: issued ? formatDateTime(prescription.issued_at) || "Issued" : outcome === "PRESCRIPTION_NEEDED" ? "Ready to issue" : "If clinically needed",
      state: issued ? "done" : outcome === "PRESCRIPTION_NEEDED" ? "current" : "pending"
    },
    {
      label: "Payment",
      meta: paid ? formatDateTime(fulfillment.paid_at) || "Paid" : issued ? medicationOrderState(appointment) : "",
      state: paid ? "done" : issued ? "current" : "pending"
    },
    {
      label: "Delivery",
      meta: delivered ? formatDateTime(fulfillment.delivered_at) : paid ? "Awaiting delivery" : "",
      state: delivered ? "done" : paid ? "current" : "pending"
    },
    {
      label: "Refill",
      meta: delivered ? "Manage from Patient Hub" : "",
      state: "pending"
    }
  ];
}

function actionState(appointment, nowMs, sessionOpened = false) {
  if (!appointment) {
    return {
      label: "",
      tone: "idle",
      canPrescribe: false,
      canComplete: false,
      canNoShow: false,
      canRecordOutcome: false
    };
  }
  const normalized = String(appointment.status || "").toLowerCase();
  const issued = prescriptionIssued(appointment);
  const completed = isCompletedStatus(normalized);
  const outcome = consultationOutcome(appointment);
  if (normalized === "no_show") {
    return {
      label: "No-show marked. Ops should follow up and rebook if the member still wants the consultation.",
      tone: "risk",
      canPrescribe: false,
      canComplete: false,
      canNoShow: false,
      canRecordOutcome: false
    };
  }
  if (normalized === "cancelled" || normalized === "canceled") {
    return {
      label: "Cancelled. No doctor action required.",
      tone: "idle",
      canPrescribe: false,
      canComplete: false,
      canNoShow: false,
      canRecordOutcome: false
    };
  }
  if (consultationNeedsOutcome(appointment)) {
    return {
      label: "Consultation completed. Record the clinical outcome for this treatment cycle.",
      tone: "current",
      canPrescribe: false,
      canComplete: false,
      canNoShow: false,
      canRecordOutcome: true
    };
  }
  if (issued) {
    const fulfillment = appointment.workbench?.fulfillment || {};
    return {
      label: fulfillment.order_id && fulfillment.paid_at
        ? "Medication paid. No doctor action required here."
        : "Prescription issued. Payment is handled outside this view.",
      tone: fulfillment.order_id && fulfillment.paid_at ? "done" : "idle",
      canPrescribe: false,
      canComplete: false,
      canNoShow: false,
      canRecordOutcome: false
    };
  }
  if (completed && closesConsultPrescriptionTask(outcome)) {
    return {
      label: "Consultation outcome recorded. No doctor action required.",
      tone: "done",
      canPrescribe: false,
      canComplete: false,
      canNoShow: false,
      canRecordOutcome: false
    };
  }
  if (completed) {
    return {
      label: "Consultation completed. Issue prescription if clinically eligible.",
      tone: "current",
      canPrescribe: true,
      canComplete: false,
      canNoShow: false,
      canRecordOutcome: false
    };
  }
  const slotEnded = appointmentSlotEnded(appointment, nowMs);
  return {
    label: appointment.meetingLink
      ? sessionOpened
        ? "The video session opened. Complete the consultation when the call ends."
        : slotEnded
        ? "The consultation slot has ended. Complete the consultation or mark no-show."
        : "Join at the scheduled time, then complete the consultation or mark no-show."
      : "Review appointment and update outcome.",
    tone: "current",
    canPrescribe: false,
    canComplete: isCompletable(appointment.status),
    canNoShow: isCompletable(appointment.status),
    canRecordOutcome: false
  };
}

function humanizeStatus(status) {
  const normalized = String(status || "").toLowerCase();
  if (normalized === "awaiting_outcome") return "Awaiting outcome";
  if (normalized === "no_show") return "No-show";
  if (normalized === "upcoming" || normalized === "booked") return "Upcoming";
  if (normalized === "completed") return "Completed";
  if (normalized === "cancelled" || normalized === "canceled") return "Cancelled";
  return toTitle(status || "Upcoming");
}

function statusTone(status) {
  const normalized = String(status || "").toLowerCase();
  if (normalized === "completed") return "done";
  if (normalized === "no_show" || normalized === "cancelled" || normalized === "canceled") return "risk";
  return "active";
}

const APPOINTMENT_STATUS_FILTERS = [
  { key: "all", label: "All" },
  { key: "needs_action", label: "Needs action" },
  { key: "upcoming", label: "Upcoming" },
  { key: "awaiting_outcome", label: "Awaiting outcome" },
  { key: "completed", label: "Completed" },
  { key: "no_show", label: "No-show" },
];

function appointmentStatusBucket(status) {
  const normalized = String(status || "").toLowerCase();
  if (normalized === "awaiting_outcome") return "awaiting_outcome";
  if (normalized === "completed") return "completed";
  if (normalized === "no_show") return "no_show";
  if (normalized === "cancelled" || normalized === "canceled") return "cancelled";
  return "upcoming";
}

function appointmentIsLiveNow(appointment, nowMs) {
  if (appointmentStatusBucket(appointment?.status) !== "upcoming") return false;
  const startMs = new Date(appointment?.scheduledStartAt || "").getTime();
  const endMs = new Date(appointment?.scheduledEndAt || "").getTime();
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) return false;
  return nowMs >= startMs && nowMs <= endMs;
}

function appointmentOutcomeActionsAvailable(appointment, nowMs) {
  if (!["upcoming", "awaiting_outcome"].includes(appointmentStatusBucket(appointment?.status))) return false;
  const startMs = new Date(appointment?.scheduledStartAt || "").getTime();
  if (!Number.isFinite(startMs)) return true;
  return nowMs >= startMs;
}

// Rx cancellation closes at the start time; booked QuickWLP consultations remain cancellable.
function appointmentStarted(appointment, nowMs) {
  const startMs = new Date(appointment?.scheduledStartAt || "").getTime();
  return Number.isFinite(startMs) && nowMs >= startMs;
}

function appointmentSlotEnded(appointment, nowMs) {
  const endMs = new Date(appointment?.scheduledEndAt || "").getTime();
  return Number.isFinite(endMs) && nowMs >= endMs;
}

function appointmentNeedsAction(appointment, nowMs) {
  if (!appointment) return false;
  const bucket = appointmentStatusBucket(appointment.status);
  if (bucket === "no_show" || bucket === "awaiting_outcome") return true;
  if (bucket === "upcoming") return appointmentIsLiveNow(appointment, nowMs);
  if (bucket !== "completed") return false;
  if (consultationNeedsOutcome(appointment)) return true;
  if (closesConsultPrescriptionTask(consultationOutcome(appointment))) return false;
  return !prescriptionIssued(appointment);
}

function nextStepLabel(appointment, nowMs, sessionOpened = false) {
  if (!appointment) return "";
  const normalized = String(appointment.status || "").toLowerCase();
  const workbench = appointment.workbench || {};
  const prescription = workbench.prescription || {};
  const fulfillment = workbench.fulfillment || {};
  if (fulfillment.delivered_at) return "Medication delivered";
  if (fulfillment.order_id && !fulfillment.delivered_at) return "Medication paid, delivery pending";
  if (prescription.status === "ISSUED" && !fulfillment.order_id) return medicationOrderState(appointment);
  if (consultationNeedsOutcome(appointment)) return "Record outcome ›";
  if (closesConsultPrescriptionTask(consultationOutcome(appointment))) return "Consultation outcome recorded";
  if (normalized === "completed") return "Issue prescription ›";
  if (normalized === "no_show") return "Follow up and rebook if needed";
  if (normalized === "cancelled" || normalized === "canceled") return "No doctor action required";
  if (appointment.meetingLink) {
    return sessionOpened || appointmentSlotEnded(appointment, nowMs)
      ? "Complete consultation ›"
      : "Join consultation ›";
  }
  return "Review appointment and update outcome ›";
}

function appointmentRowContext(appointment) {
  const consultationTag = String(appointment.consultationKind || "").toUpperCase() === "LAB_REVIEW" ? "Lab review" : "";
  if (appointment.source === "quickwlp") {
    return [appointment.service || consultationTag, appointmentContextLabel(appointment)].filter(Boolean).join(" · ");
  }
  const track = appointment.trackKey === "weight-loss" ? "Weight loss" : toTitle(appointment.trackKey || "Rx");
  return [appointment.service || consultationTag, `${track} Rx`].filter(Boolean).join(" · ");
}

function appointmentRowTime(appointment, selectedDate) {
  if (!appointment?.date || appointment.date === selectedDate) return appointment?.time || "";
  const [, month, day] = String(appointment.date).split("-");
  return `${Number(day)}/${Number(month)} · ${appointment.time}`;
}

function sourceTagLabel(value) {
  const normalized = String(value || "").trim().toUpperCase();
  if (normalized === "JUSTLIFE") return "Justlife";
  if (normalized === "NOVO_NORDISK") return "Novo Nordisk";
  if (normalized === "REGULAR") return "Regular";
  return toTitle(normalized);
}

function appointmentContextLabel(appointment) {
  if (appointment.source === "quickwlp") {
    const track = quickConsultTrackLabel(appointment.trackKey, appointment.consultationKind);
    return ["Quick Consult", track, appointment.sourceTag ? sourceTagLabel(appointment.sourceTag) : ""].filter(Boolean).join(" · ");
  }
  const track = appointment.trackKey === "weight-loss" ? "Weight Loss" : toTitle(appointment.trackKey || "Rx");
  return `${track} · Rx`;
}

function InfoRow({ label, value }) {
  if (value === null || value === undefined || value === "") return null;
  return (
    <div className="workbench-info-row">
      <span>{label}</span>
      <strong>{value || "Not provided"}</strong>
    </div>
  );
}

function WorkbenchMetric({ label, value, tone = "" }) {
  return (
    <div className={`workbench-metric ${tone}`}>
      <span>{label}</span>
      <strong>{value || "Not provided"}</strong>
    </div>
  );
}

function WorkbenchItems({ items }) {
  const list = Array.isArray(items) ? items : [];
  if (!list.length) return <div className="workbench-empty">No medication items yet.</div>;
  return (
    <div className="workbench-item-list">
      {list.map((item, index) => (
        <div key={`${item.name}-${index}`} className="workbench-item-row">
          <div>
            <strong>{item.name || "Medication"}</strong>
            {item.instructions && <span>{item.instructions}</span>}
          </div>
          <em>Qty {item.quantity || 1}</em>
        </div>
      ))}
    </div>
  );
}

function ConsultationHistory({ history, loading, currentId }) {
  const list = Array.isArray(history) ? history.filter((item) => item.id !== currentId).slice(0, 4) : [];
  if (loading) return <div className="workbench-empty">Loading consultation history...</div>;
  if (!list.length) return <div className="workbench-empty">No previous consultations found.</div>;
  return (
    <div className="workbench-history-list">
      {list.map((item) => (
        <div key={item.id || `${item.title}-${item.date}`} className="workbench-history-row">
          <div>
            <strong>{item.title || "Consultation"}</strong>
            {item.note && <span>{item.note}</span>}
          </div>
          <em>{formatDateTime(item.date)}</em>
        </div>
      ))}
    </div>
  );
}

function itemNames(items) {
  const list = Array.isArray(items) ? items : [];
  return list
    .map((item) => {
      const quantity = Number(item.quantity || 1);
      return `${item.name || "Medication"}${quantity > 1 ? ` x${quantity}` : ""}`;
    })
    .filter(Boolean)
    .join(" · ");
}

function HistoryRows({ rows, emptyText, renderTitle, renderMeta }) {
  const list = Array.isArray(rows) ? rows.slice(0, 4) : [];
  if (!list.length) return <div className="workbench-empty">{emptyText}</div>;
  return (
    <div className="workbench-history-list">
      {list.map((item, index) => (
        <div key={item.id || item.order_id || `${renderTitle(item)}-${index}`} className="workbench-history-row">
          <div>
            <strong>{renderTitle(item)}</strong>
            <span>{renderMeta(item)}</span>
          </div>
          <em>{formatDateTime(item.issued_at || item.delivered_at || item.submitted_at || item.date)}</em>
        </div>
      ))}
    </div>
  );
}

function OperationalChecklist({ appointment }) {
  const ClinicalThread = window.DD_UI.ClinicalThread;
  return <ClinicalThread steps={consultationChecklist(appointment)} layout="vertical" />;
}

function mapAppointment(item) {
  const patient = item.patient || {};
  return {
    id: item.id,
    source: item.source || "rx",
    quickWlpLeadId: item.quickwlp_lead_id,
    patientId: item.patient_id,
    time: item.time,
    duration: item.duration_minutes,
    service: item.service_name,
    type: item.visit_type === "video" ? "Video call" : toTitle(item.visit_type),
    location: item.location_label,
    status: item.status,
    patient: {
      id: patient.id || item.patient_id,
      customerId: patient.customer_id || patient.customerId || item.customer_id || "",
      name: patient.name || "Unknown patient",
      initials: patient.initials || "P",
      age: patient.age,
      sex: toTitle(patient.sex),
      phone: patient.phone,
      email: patient.email,
      whatsapp: patient.whatsapp,
      chat: patient.chat || item.chat || { available: false, unavailable_reason: "chat_locked" },
    },
    chat: item.chat || patient.chat || { available: false, unavailable_reason: "chat_locked" },
    date: item.date,
    scheduledStartAt: item.scheduled_start_at,
    scheduledEndAt: item.scheduled_end_at,
    meetingLink: item.meeting_link,
    trackKey: item.track_key,
    consultationKind: item.consultation_kind,
    sourceTag: item.source_tag,
    b2bPartnerId: item.b2b_partner_id || "",
    b2bPartnerName: item.b2b_partner_name || "",
    b2bCommissionBps: item.b2b_commission_bps,
    b2bPromoCode: item.b2b_promo_code || "",
    doctorId: item.doctor_id,
    workbench: item.workbench || null,
  };
}

function AppointmentsView({ onOpenPatient, onOpenChat, onPrescribeRx, onPrescribeQuickWlp, onTodayCountChange }) {
  const { I, Avatar, Topbar, StatusChip, ClinicalContextBanner, ConfirmationModal, ActionToast } = window.DD_UI;
  const PatientChart = window.DD_PatientChart;
  const ConsultOutcomeModal = window.DD_ConsultOutcomeModal;
  const currentDate = useMemoA(() => dubaiToday(), []);
  const [selectedDate, setSelectedDate] = useStateA(currentDate);
  const [today, setToday] = useStateA([]);
  const [week, setWeek] = useStateA([]);
  const [selectedId, setSelectedId] = useStateA(null);
  const [detailNote, setDetailNote] = useStateA(null);
  const [loading, setLoading] = useStateA(true);
  const [error, setError] = useStateA("");
  const [refreshError, setRefreshError] = useStateA("");
  const [refreshing, setRefreshing] = useStateA(false);
  const [lastUpdated, setLastUpdated] = useStateA(null);
  const pendingRequest = React.useRef(null);
  const [joiningId, setJoiningId] = useStateA(null);
  const [callingId, setCallingId] = useStateA(null);
  const [callConfirm, setCallConfirm] = useStateA(null);
  const [phoneTarget, setPhoneTarget] = useStateA(null);
  const [completingId, setCompletingId] = useStateA(null);
  const [completeConfirm, setCompleteConfirm] = useStateA(null);
  const [noShowingId, setNoShowingId] = useStateA(null);
  const [noShowConfirm, setNoShowConfirm] = useStateA(null);
  const [cancellingId, setCancellingId] = useStateA(null);
  const [cancelConfirm, setCancelConfirm] = useStateA(null);
  const [patientProfiles, setPatientProfiles] = useStateA([]);
  const [profilesLoading, setProfilesLoading] = useStateA(false);
  const [profilesLoaded, setProfilesLoaded] = useStateA(false);
  const [callToast, setCallToast] = useStateA("");
  const [statusFilter, setStatusFilter] = useStateA("all");
  const [scheduleScope, setScheduleScope] = useStateA("day");
  const [nowMs, setNowMs] = useStateA(() => Date.now());
  const [outcomeTarget, setOutcomeTarget] = useStateA(null);
  const [joinedAppointments, setJoinedAppointments] = useStateA({});

  const loadAppointments = React.useCallback(async ({ background = false } = {}) => {
    if (background && pendingRequest.current) return;
    pendingRequest.current?.abort();
    const controller = new AbortController();
    pendingRequest.current = controller;
    const timeout = window.setTimeout(() => controller.abort(), 15_000);
    if (!background) setLoading(true);
    setRefreshing(true);
    try {
      const data = await fetchJson(`${API_BASE}/doctor/dashboard/appointments?date=${selectedDate}&doctor_id=${encodeURIComponent(DOCTOR_ID)}`, {
        signal: controller.signal,
        cache: "no-store",
      });
      if (pendingRequest.current !== controller || controller.signal.aborted) return;
      if (!Array.isArray(data.today) || !Array.isArray(data.week)) throw new Error("Invalid schedule response");
      const nextToday = data.today.map(mapAppointment).sort((a, b) => a.time.localeCompare(b.time));
      const nextWeek = data.week.map(mapAppointment).sort((a, b) => {
        const dateCompare = String(a.date).localeCompare(String(b.date));
        return dateCompare || a.time.localeCompare(b.time);
      });

      setToday(nextToday);
      setWeek(nextWeek);
      setLastUpdated(Date.now());
      setRefreshError("");
      if (selectedDate === dubaiToday()) onTodayCountChange?.(nextToday.length);
      setSelectedId((current) => {
        const all = [...nextToday, ...nextWeek];
        if (current && all.some((appointment) => appointment.id === current)) return current;
        return nextToday.find((appointment) => appointment.status === "upcoming")?.id || nextToday[0]?.id || nextWeek[0]?.id || null;
      });
    } catch {
      if (pendingRequest.current === controller) {
        setRefreshError("Could not refresh the schedule. New bookings or changes may be missing. Please retry.");
      }
    } finally {
      window.clearTimeout(timeout);
      if (pendingRequest.current === controller) {
        pendingRequest.current = null;
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [selectedDate, onTodayCountChange]);

  useEffectA(() => {
    setToday([]);
    setWeek([]);
    setSelectedId(null);
    setLastUpdated(null);
    setRefreshError("");
    loadAppointments();
    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible") loadAppointments({ background: true });
    };
    const timer = window.setInterval(refreshWhenVisible, 30_000);
    window.addEventListener("focus", refreshWhenVisible);
    window.addEventListener("online", refreshWhenVisible);
    document.addEventListener("visibilitychange", refreshWhenVisible);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refreshWhenVisible);
      window.removeEventListener("online", refreshWhenVisible);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
      pendingRequest.current?.abort();
      pendingRequest.current = null;
    };
  }, [loadAppointments]);

  const loadPatientProfiles = React.useCallback(async () => {
    if (profilesLoaded || profilesLoading) return;
    setProfilesLoading(true);
    try {
      const data = await fetchJson(`${API_BASE}/doctor/dashboard/patients?doctor_id=${DOCTOR_ID}`);
      setPatientProfiles(Array.isArray(data.patients) ? data.patients : []);
      setProfilesLoaded(true);
    } catch {
      setPatientProfiles([]);
      setProfilesLoaded(true);
    } finally {
      setProfilesLoading(false);
    }
  }, [profilesLoaded, profilesLoading]);

  const allAppointments = useMemoA(() => [...today, ...week].map((appointment) => {
    const status = String(appointment.status || "").toLowerCase();
    const endMs = new Date(appointment.scheduledEndAt || "").getTime();
    // Older API responses retain BOOKED until a doctor records attendance.
    return appointment.source === "quickwlp" && ["booked", "upcoming"].includes(status)
      && Number.isFinite(endMs) && nowMs >= endMs
      ? { ...appointment, status: "awaiting_outcome" }
      : appointment;
  }), [nowMs, today, week]);
  const selected = allAppointments.find((appointment) => appointment.id === selectedId) || null;
  // Detail-only data never enters the schedule arrays or action/prescribing payloads.
  const selectedBookingNotes = detailNote && detailNote.id === selected?.id ? detailNote.text : "";
  const selectedNoteError = detailNote && detailNote.id === selected?.id && detailNote.error;
  const selectedPatient = selected?.patient || null;
  const selectedIsQuickWlp = selected?.source === "quickwlp";
  const selectedTrackLabel = selected?.trackKey === "weight-loss" ? "Weight loss"
    : selectedIsQuickWlp ? quickConsultTrackLabel(selected.trackKey, selected.consultationKind) || "Quick Consult"
    : toTitle(selected?.trackKey || "Rx");
  const selectedWorkbench = selected?.workbench || null;
  const selectedAssessment = selectedWorkbench?.assessment || {};
  const selectedPrescription = selectedWorkbench?.prescription || {};
  const selectedFulfillment = selectedWorkbench?.fulfillment || {};
  const selectedMedicationAmount = medicationOrderAmount(selected);
  const selectedPrescriptionIssued = selectedPrescription.status === "ISSUED";
  const selectedPrescriptionItems = Array.isArray(selectedPrescription.items) ? selectedPrescription.items : [];
  const hasMedicationOrderDetails = Boolean(
    selectedPrescriptionIssued ||
    selectedFulfillment.status ||
    selectedFulfillment.order_id ||
    selectedFulfillment.paid_at ||
    selectedFulfillment.delivered_at ||
    selectedFulfillment.amount_fils
  );
  const selectedActionState = actionState(selected, nowMs, Boolean(joinedAppointments[selected?.id]));
  const selectedHasPatientChart = Boolean(selectedPatient?.id && (!selectedIsQuickWlp || selectedPatient.id !== selected.quickWlpLeadId));
  const selectedProfile = selected
    ? patientProfiles.find((profile) => profile.id === selected.patientId || profile.id === selectedPatient?.id)
    : null;
  const selectedHistory = selectedProfile?.visit_history || [];
  const selectedOutcomeUnlocked = selected ? appointmentOutcomeActionsAvailable(selected, nowMs) : false;
  const canCompleteSelected = selectedActionState.canComplete && selectedOutcomeUnlocked;
  const canNoShowSelected = selectedActionState.canNoShow && selectedOutcomeUnlocked;
  const canCancelSelected = Boolean(selected && !isClosedStatus(selected.status) && (selectedIsQuickWlp || !appointmentStarted(selected, nowMs)));
  const canRecordOutcomeSelected = selectedActionState.canRecordOutcome;
  const canPrescribeSelectedRx = selected && !selectedIsQuickWlp && selectedActionState.canPrescribe;
  const selectedHasMedicationOrder = Boolean(
    selectedPrescriptionIssued ||
    selectedFulfillment.order_id ||
    selectedFulfillment.paid_at ||
    selectedFulfillment.delivered_at
  );
  const canPrescribeSelectedQuickWlp =
    selectedIsQuickWlp &&
    selectedActionState.canPrescribe &&
    !blocksQuickWlpPrescription(selected.status) &&
    !selectedHasMedicationOrder;
  const selectedHasJoinAction = Boolean(
    selected?.meetingLink &&
    appointmentStatusBucket(selected.status) === "upcoming" &&
    !joinedAppointments[selected.id] &&
    !appointmentSlotEnded(selected, nowMs)
  );
  const selectedHasPhoneAction = Boolean(selected);
  const selectedPatientPhone = String(selectedPatient?.phone || "").trim();
  const selectedHasClinicalActions = Boolean(
    selectedHasJoinAction ||
    selectedHasPhoneAction ||
    canCompleteSelected ||
    canNoShowSelected ||
    canCancelSelected ||
    canRecordOutcomeSelected ||
    canPrescribeSelectedRx ||
    canPrescribeSelectedQuickWlp
  );
  const selectedHasLockedOutcomeNote = Boolean(
    selectedActionState.canComplete &&
    !selectedOutcomeUnlocked &&
    appointmentStatusBucket(selected?.status) === "upcoming"
  );
  const selectedConsultationHistoryRows = Array.isArray(selectedHistory)
    ? selectedHistory.filter((item) => item.id !== selected?.id)
    : [];
  const selectedPrescriptionHistoryRows = Array.isArray(selectedProfile?.rx_prescription_history) ? selectedProfile.rx_prescription_history : [];
  const selectedDeliveredMedicationRows = Array.isArray(selectedProfile?.delivered_medications) ? selectedProfile.delivered_medications : [];
  const selectedRefillHistoryRows = Array.isArray(selectedProfile?.refill_history) ? selectedProfile.refill_history : [];
  const selectedMemberLabel = selectedPatient
    ? [selectedPatient.age ? `${selectedPatient.age}y` : "", selectedPatient.sex && selectedPatient.sex !== "Unknown" ? selectedPatient.sex : ""].filter(Boolean).join(" · ")
    : "";
  const selectedHeightWeight = [
    selectedAssessment.height_cm ? `${selectedAssessment.height_cm} cm` : "",
    selectedAssessment.weight_kg ? `${selectedAssessment.weight_kg} kg` : "",
  ].filter(Boolean).join(" · ");
  const selectedAllergies = (selectedAssessment.allergies || []).join(", ");
  const selectedConditions = (selectedAssessment.conditions || []).join(", ");
  const hasClinicalSummary = Boolean(
    (selectedIsQuickWlp && selectedAssessment.preferred_medication) ||
    selectedHeightWeight ||
    selectedAssessment.bmi ||
    selectedAllergies ||
    selectedConditions ||
    selectedAssessment.latest_submitted_at
  );
  const scheduleAppointments = useMemoA(() => (
    scheduleScope === "week" ? allAppointments : allAppointments.slice(0, today.length)
  ), [allAppointments, scheduleScope, today.length]);
  const statusCounts = useMemoA(() => {
    return scheduleAppointments.reduce((counts, appointment) => {
      const bucket = appointmentStatusBucket(appointment.status);
      counts.all += 1;
      if (appointmentNeedsAction(appointment, nowMs)) counts.needs_action += 1;
      if (bucket === "upcoming" || bucket === "awaiting_outcome" || bucket === "completed" || bucket === "no_show") {
        counts[bucket] += 1;
      }
      return counts;
    }, { all: 0, needs_action: 0, upcoming: 0, awaiting_outcome: 0, completed: 0, no_show: 0 });
  }, [nowMs, scheduleAppointments]);
  const visibleAppointments = useMemoA(() => {
    if (statusFilter === "all") return scheduleAppointments;
    if (statusFilter === "needs_action") return scheduleAppointments.filter((appointment) => appointmentNeedsAction(appointment, nowMs));
    return scheduleAppointments.filter((appointment) => appointmentStatusBucket(appointment.status) === statusFilter);
  }, [nowMs, scheduleAppointments, statusFilter]);
  const nextScheduledDay = useMemoA(() => {
    const next = [...week]
      .filter((appointment) => appointment.date > selectedDate)
      .sort((left, right) => String(left.date).localeCompare(String(right.date)) || left.time.localeCompare(right.time));
    if (!next.length) return null;
    return {
      date: next[0].date,
      count: next.filter((appointment) => appointment.date === next[0].date).length,
    };
  }, [selectedDate, week]);
  const activeFilterLabel = APPOINTMENT_STATUS_FILTERS.find((filter) => filter.key === statusFilter)?.label || "appointments";
  const activeAppointmentId = visibleAppointments.find((appointment) => appointmentIsLiveNow(appointment, nowMs))?.id || null;
  const dateStr = formatScreenDate(selectedDate);
  const isToday = selectedDate === currentDate;
  const isTomorrow = selectedDate === addDays(currentDate, 1);

  useEffectA(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 60 * 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffectA(() => {
    if (selected) loadPatientProfiles();
  }, [loadPatientProfiles, selected?.id]);

  useEffectA(() => {
    if (!visibleAppointments.length) return;
    if (visibleAppointments.some((appointment) => appointment.id === selectedId)) return;
    setSelectedId(visibleAppointments[0].id);
  }, [selectedId, visibleAppointments]);

  useEffectA(() => {
    if (!selectedId) return;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 15_000);
    let active = true;
    setDetailNote(null);
    fetchJson(`${API_BASE}/doctor/appointments/${encodeURIComponent(selectedId)}`, {
      signal: controller.signal,
      cache: "no-store",
    }).then((detail) => {
      if (!active || controller.signal.aborted) return;
      if (detail.id !== selectedId) throw new Error("Invalid appointment detail");
      setDetailNote({ id: selectedId, text: typeof detail.booking_notes === "string" ? detail.booking_notes : "" });
    }).catch(() => {
      if (active) setDetailNote({ id: selectedId, text: "", error: true });
    }).finally(() => window.clearTimeout(timeout));
    return () => {
      active = false;
      controller.abort();
      window.clearTimeout(timeout);
    };
  }, [selectedId, lastUpdated]);

  const joinAppointment = async (appointment, event) => {
    event.stopPropagation();
    setJoiningId(appointment.id);
    try {
      const response = await authFetch(`${API_BASE}/doctor/appointments/${appointment.id}/session`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const data = await response.json();
      if (!response.ok || !data.session_url) throw new Error(data.error || data.status || "session_unavailable");
      setJoinedAppointments((current) => ({ ...current, [appointment.id]: true }));
      window.open(data.session_url, "_blank", "noopener,noreferrer");
    } catch {
      setError("Could not open the appointment session.");
    } finally {
      setJoiningId(null);
    }
  };
  const callPatient = async () => {
    if (!callConfirm) return;
    const appointment = callConfirm;
    setCallingId(appointment.id);
    setCallConfirm(null);
    setError("");
    try {
      const response = await authFetch(`${API_BASE}/doctor/appointments/${appointment.id}/call`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ doctor_id: DOCTOR_ID }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "call_failed");
      setCallToast(`Calling ${appointment.patient.name}`);
      setTimeout(() => setCallToast(""), 2400);
    } catch {
      setError("Could not call the patient for this appointment.");
    } finally {
      setCallingId(null);
    }
  };
  const copyPatientPhone = async () => {
    const phone = String(phoneTarget?.patient?.phone || "").trim();
    if (!phone) return;
    try {
      await window.navigator.clipboard.writeText(phone);
      setPhoneTarget(null);
      setCallToast("Phone number copied");
      setTimeout(() => setCallToast(""), 2400);
    } catch {
      setCallToast("Could not copy. Dial the number shown.");
      setTimeout(() => setCallToast(""), 3200);
    }
  };
  const completeConsultation = async () => {
    if (!completeConfirm) return;
    const appointment = completeConfirm;
    setCompletingId(appointment.id);
    setCompleteConfirm(null);
    setError("");
    try {
      const response = await authFetch(`${API_BASE}/doctor/appointments/${appointment.id}/complete`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          doctor_id: DOCTOR_ID,
          completion_notes_json: {
            note: "Consultation completed from doctor dashboard.",
          },
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "complete_failed");
      setCallToast(`Completed ${appointment.patient.name}'s consultation`);
      setTimeout(() => setCallToast(""), 2400);
      await loadAppointments();
    } catch {
      setError("Could not complete this consultation.");
    } finally {
      setCompletingId(null);
    }
  };
  const markNoShow = async () => {
    if (!noShowConfirm) return;
    const appointment = noShowConfirm;
    setNoShowingId(appointment.id);
    setNoShowConfirm(null);
    setError("");
    try {
      const response = await authFetch(`${API_BASE}/doctor/appointments/${appointment.id}/no-show`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          doctor_id: DOCTOR_ID,
          completion_notes_json: {
            note: "Marked no-show from doctor dashboard.",
          },
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "no_show_failed");
      setCallToast(`Marked ${appointment.patient.name} as no-show`);
      setTimeout(() => setCallToast(""), 2400);
      await loadAppointments();
    } catch {
      setError("Could not mark this consultation as no-show.");
    } finally {
      setNoShowingId(null);
    }
  };
  const cancelConsultation = async () => {
    if (!cancelConfirm) return;
    const appointment = cancelConfirm;
    setCancelConfirm(null);
    if (appointment.source !== "quickwlp" && appointmentStarted(appointment, Date.now())) {
      setError("This consultation has started. Mark it as a no-show instead.");
      return;
    }
    setCancellingId(appointment.id);
    setError("");
    try {
      const response = await authFetch(`${API_BASE}/doctor/appointments/${appointment.id}/cancel`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          doctor_id: DOCTOR_ID,
          completion_notes_json: {
            note: "Cancelled from doctor dashboard.",
          },
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "cancel_failed");
      setCallToast(`Cancelled ${appointment.patient.name}'s consultation`);
      setTimeout(() => setCallToast(""), 2400);
      await loadAppointments();
    } catch {
      setError("Could not cancel this consultation.");
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <>
      <Topbar
        title="Schedule"
        subtitle={`${dateStr} · Dubai time ${formatDubaiClock(nowMs)}`}
        right={(
          <div className="apt-header-actions" aria-label="Appointment date navigation">
            <button type="button" className="btn-icon" onClick={() => setSelectedDate((date) => addDays(date, -1))} aria-label="Previous day" title="Previous day">
              {I.chevronLeft}
            </button>
            <button type="button" className={`apt-today-button ${isToday && scheduleScope === "day" ? "active" : ""}`} onClick={() => { setScheduleScope("day"); setSelectedDate(currentDate); }}>
              Today
            </button>
            <button type="button" className={`apt-today-button ${isTomorrow && scheduleScope === "day" ? "active" : ""}`} onClick={() => { setScheduleScope("day"); setSelectedDate(addDays(currentDate, 1)); }}>
              Tomorrow
            </button>
            <button type="button" className={`apt-today-button ${scheduleScope === "week" ? "active" : ""}`} onClick={() => setScheduleScope("week")}>7 days</button>
            <button type="button" className="btn-icon" onClick={() => setSelectedDate((date) => addDays(date, 1))} aria-label="Next day" title="Next day">
              {I.chevronRight}
            </button>
          </div>
        )}
      />
      <div className="apt-layout">
        <div className="apt-main dd-scroll">
          <div className="apt-status-filters" aria-label="Appointment status filters">
            {APPOINTMENT_STATUS_FILTERS.map((filter) => (
              <button
                key={filter.key}
                type="button"
                className={`apt-filter-chip ${statusFilter === filter.key ? "active" : ""} ${filter.key}`}
                onClick={() => setStatusFilter(filter.key)}
              >
                <span>{filter.label}</span>
                <strong>{loading ? "..." : statusCounts[filter.key]}</strong>
              </button>
            ))}
          </div>

          <div className="apt-refresh-status">
            <span>{lastUpdated ? `Updated ${formatDubaiClock(lastUpdated)} Dubai time · Auto-refresh every 30s` : "Schedule not yet updated"}</span>
            <button type="button" className="btn-ghost" disabled={refreshing} onClick={() => loadAppointments({ background: true })}>
              {refreshing ? "Refreshing…" : "Refresh schedule"}
            </button>
          </div>
          {refreshError && (
            <div className="api-state" role="alert">
              <span>{refreshError}</span>
              <button type="button" className="btn-ghost" disabled={refreshing} onClick={() => loadAppointments({ background: true })}>Retry refresh</button>
            </div>
          )}
          {error && (
            <div className="api-state">
              <span>{error} Nothing was changed.</span>
              <button type="button" className="btn-ghost" onClick={() => { setError(""); loadAppointments(); }}>Retry</button>
            </div>
          )}

          {loading ? (
            <div className="apt-loading">
              <div />
              <div />
              <div />
            </div>
          ) : !lastUpdated && refreshError ? null : scheduleAppointments.length === 0 ? (
            <div className="empty-state apt-empty">
              <strong>No consultations scheduled for this {scheduleScope === "week" ? "window" : "day"}</strong>
              {nextScheduledDay ? (
                <>
                  <span>{nextScheduledDay.count} consultation{nextScheduledDay.count === 1 ? "" : "s"} on {formatSectionDate(nextScheduledDay.date)}</span>
                  <button type="button" className="btn-ghost" onClick={() => { setScheduleScope("day"); setSelectedDate(nextScheduledDay.date); }}>Go to next scheduled day</button>
                </>
              ) : <span>No later consultations are available in this schedule window.</span>}
            </div>
          ) : visibleAppointments.length === 0 ? (
            <div className="empty-state apt-empty">No {activeFilterLabel.toLowerCase()} consultations for this {scheduleScope === "week" ? "window" : "date"}</div>
          ) : (
            <div className="timeline">
              {visibleAppointments.map((a) => {
                const isNow = a.id === activeAppointmentId;
                const isSel = a.id === selectedId;
                const rowNextStep = nextStepLabel(a, nowMs, Boolean(joinedAppointments[a.id]));
                return (
                  <div key={a.id} className={"tl-row" + (isNow ? " now" : "") + (isSel ? " selected" : "")}>
                    <div className="time">{appointmentRowTime(a, selectedDate)}</div>
                    <div className="dot-mark"></div>
                    <button type="button" className={"apt-card" + (isSel ? " selected" : "") + (isNow && !isSel ? " now-card" : "")}
                         onClick={() => setSelectedId(a.id)}>
                      <div className="apt-row-main">
                        <div className="apt-row-primary">
                          <div className="apt-name">{a.patient.name}</div>
                          <div className="apt-meta">
                            <span>{appointmentRowContext(a)}</span>
                          </div>
                        </div>
                        <div className="apt-row-decision">
                          <span className={rowNextStep.endsWith("›") ? "actionable" : ""}>{rowNextStep}</span>
                          <StatusChip label={humanizeStatus(a.status)} tone={statusTone(a.status)} className="apt-row-chip" />
                        </div>
                      </div>
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="apt-side dd-scroll">
          {loading ? (
            <div className="empty-state">Loading appointments...</div>
          ) : selected && selectedPatient ? (
            <div className="consult-workbench fade-in" key={selected.id}>
              <div className="workbench-head">
                <Avatar initials={selectedPatient.initials} name={selectedPatient.name} size="lg" />
                <div className="workbench-identity">
                  <div className="workbench-name">{selectedPatient.name}</div>
                  {selectedIsQuickWlp && <div className="workbench-meta">{appointmentContextLabel(selected)}</div>}
                  <div className="workbench-meta">
                    {[selectedPatient.phone, selectedPatient.email].filter(Boolean).join(" · ") || "Contact not provided"}
                  </div>
                </div>
                <StatusChip label={humanizeStatus(selected.status)} tone={statusTone(selected.status)} className="workbench-status" />
              </div>

              {selectedBookingNotes?.trim() && (
                <section className="workbench-section">
                  <div className="workbench-section-title">Note from the support team</div>
                  <div className="workbench-booking-note">{selectedBookingNotes}</div>
                </section>
              )}
              {selectedNoteError && <div className="workbench-empty" role="status">Could not load the support note.</div>}

              <div className={`workbench-overview${hasMedicationOrderDetails ? "" : " compact"}`}>
                <WorkbenchMetric label="Slot" value={`${selected.time} · ${selected.duration} min`} />
                <WorkbenchMetric label="Service" value={selected.service || (selectedIsQuickWlp ? "Quick Consult" : "Lifestyle Rx")} />
                <WorkbenchMetric label="Track" value={selectedTrackLabel} />
                {hasMedicationOrderDetails && (
                  <WorkbenchMetric label="Order" value={medicationOrderState(selected)} tone={selectedFulfillment.delivered_at ? "done" : selectedPrescription.status === "ISSUED" ? "current" : ""} />
                )}
              </div>

              <section className="workbench-section workbench-thread-section">
                <div className="workbench-section-title">Clinical thread</div>
                <OperationalChecklist appointment={selected} />
              </section>

              <div className={`workbench-next ${selectedActionState.tone}`}>
                <span>What happens next</span>
                <strong>{selectedActionState.label || nextStepLabel(selected, nowMs, Boolean(joinedAppointments[selected.id]))}</strong>
              </div>

              <ClinicalContextBanner
                allergies={selectedAssessment.allergies}
                conditions={selectedAssessment.conditions}
                label="Safety"
                always
              />

              {PatientChart && selectedHasPatientChart ? (
                <section className="workbench-section workbench-patient-chart">
                  <div className="workbench-section-title">Clinical context</div>
                  <PatientChart
                    patientId={selectedPatient.id}
                    mode="appointment"
                    focus="schedule"
                    context={{ appointment: selected, label: "Schedule" }}
                    onOpenPatient={onOpenPatient}
                    onPrescribe={({ patientId, trackKey, mode }) => onPrescribeRx?.({ ...selected, patientId, trackKey, prescriptionMode: mode })}
                  />
                </section>
              ) : (
                <>
                  <section className="workbench-section">
                    <div className="workbench-section-title">Visit details</div>
                    <InfoRow label="Service" value={selected.service} />
                    <InfoRow label="Mode" value={selected.type} />
                    <InfoRow label="Member" value={selectedMemberLabel} />
                    {selectedPatient.whatsapp && <InfoRow label="WhatsApp" value={selectedPatient.whatsapp} />}
                  </section>

                  {hasClinicalSummary && (
                <section className="workbench-section">
                  <div className="workbench-section-title">Clinical summary</div>
                  {selectedIsQuickWlp && <InfoRow label="Preferred" value={selectedAssessment.preferred_medication} />}
                  <InfoRow label="Height / weight" value={selectedHeightWeight} />
                  <InfoRow label="BMI" value={selectedAssessment.bmi} />
                  <InfoRow label="Allergies" value={selectedAllergies} />
                  <InfoRow label="Conditions" value={selectedConditions} />
                  <InfoRow label="Assessment" value={formatDateTime(selectedAssessment.latest_submitted_at)} />
                </section>
                  )}

                  {selectedPrescriptionIssued && (
                <section className="workbench-section">
                  <div className="workbench-section-title">Prescription</div>
                  <InfoRow label="Status" value="Issued" />
                  {selectedPrescription.issued_at && <InfoRow label="Issued" value={formatDateTime(selectedPrescription.issued_at)} />}
                </section>
                  )}

                  {hasMedicationOrderDetails && (
                <section className="workbench-section">
                  <div className="workbench-section-title">Medication order</div>
                  <InfoRow label="Status" value={medicationOrderState(selected)} />
                  {selectedMedicationAmount.value && <InfoRow label={selectedMedicationAmount.label} value={selectedMedicationAmount.value} />}
                  {selectedFulfillment.order_id && <InfoRow label="Shipment" value={selectedFulfillment.order_id} />}
                  {selectedFulfillment.delivered_at && <InfoRow label="Delivered" value={formatDateTime(selectedFulfillment.delivered_at)} />}
                  {selectedPrescriptionItems.length > 0 && <WorkbenchItems items={selectedPrescriptionItems} />}
                </section>
                  )}

                  {!selectedIsQuickWlp && ((profilesLoading && !profilesLoaded) || selectedConsultationHistoryRows.length > 0) && (
                <section className="workbench-section">
                  <div className="workbench-section-title">Consultation history</div>
                  <ConsultationHistory history={selectedHistory} loading={profilesLoading && !profilesLoaded} currentId={selected.id} />
                </section>
                  )}

                  {!selectedIsQuickWlp && selectedPrescriptionHistoryRows.length > 0 && (
                <section className="workbench-section">
                  <div className="workbench-section-title">Prescription history</div>
                  <HistoryRows
                    rows={selectedProfile?.rx_prescription_history}
                    emptyText="No prior RX prescriptions found."
                    renderTitle={(item) => item.title || (item.track_key === "weight-loss" ? "Weight Loss Rx plan" : "Peptide Protocol plan")}
                    renderMeta={(item) => [
                      toTitle(item.status || "Issued"),
                      itemNames(item.items),
                      formatAedFromFils(item.amount_fils)
                    ].filter(Boolean).join(" · ")}
                  />
                </section>
                  )}

                  {!selectedIsQuickWlp && selectedDeliveredMedicationRows.length > 0 && (
                <section className="workbench-section">
                  <div className="workbench-section-title">Delivered medication</div>
                  <HistoryRows
                    rows={selectedProfile?.delivered_medications}
                    emptyText="No delivered medication orders found."
                    renderTitle={(item) => itemNames(item.items) || item.order_id || "Delivered medication"}
                    renderMeta={(item) => [
                      item.order_id,
                      formatAedFromFils(item.amount_fils),
                      item.paid_at ? `Paid ${formatDateTime(item.paid_at)}` : ""
                    ].filter(Boolean).join(" · ")}
                  />
                </section>
                  )}

                  {!selectedIsQuickWlp && selectedRefillHistoryRows.length > 0 && (
                <section className="workbench-section">
                  <div className="workbench-section-title">Refill history</div>
                  <HistoryRows
                    rows={selectedProfile?.refill_history}
                    emptyText="No refill requests found."
                    renderTitle={(item) => toTitle(item.status || "Refill request")}
                    renderMeta={(item) => [
                      item.dosage_adjustment ? toTitle(item.dosage_adjustment) : "",
                      item.side_effects ? `Side effects: ${toTitle(item.side_effects)}` : "",
                      item.reviewed_at ? `Reviewed ${formatDateTime(item.reviewed_at)}` : ""
                    ].filter(Boolean).join(" · ")}
                  />
                </section>
                  )}
                </>
              )}

              {(selectedHasClinicalActions || selectedHasPatientChart || !selectedIsQuickWlp || selectedHasLockedOutcomeNote) && (
                <section className="workbench-section workbench-section-actions">
                  <div className="workbench-actions workbench-actions-primary">
                    {selectedHasJoinAction ? (
                      <button className="workbench-action-button primary" onClick={(event) => joinAppointment(selected, event)} disabled={joiningId === selected.id}>
                        {I.video}<span>{joiningId === selected.id ? "Opening session..." : "Join video consultation"}</span>
                      </button>
                    ) : canCompleteSelected ? (
                      <button
                        className="workbench-action-button primary"
                        onClick={() => setCompleteConfirm(selected)}
                        disabled={completingId === selected.id}
                      >
                        {I.check}<span>{completingId === selected.id ? "Completing..." : "Complete consultation"}</span>
                      </button>
                    ) : canRecordOutcomeSelected ? (
                      <button className="workbench-action-button primary" onClick={() => setOutcomeTarget(selected)}>
                        {I.check}<span>Record outcome</span>
                      </button>
                    ) : canPrescribeSelectedQuickWlp ? (
                      <button className="workbench-action-button primary" onClick={() => onPrescribeQuickWlp?.(selected)}>
                        {I.pill}<span>Issue prescription</span>
                      </button>
                    ) : canPrescribeSelectedRx ? (
                      <button className="workbench-action-button primary" onClick={() => onPrescribeRx?.(selected)}>
                        {I.pill}<span>Issue prescription</span>
                      </button>
                    ) : null}
                  </div>

                  <div className="workbench-actions workbench-actions-secondary">
                    <button
                      className="workbench-action-button secondary"
                      onClick={() => selectedIsQuickWlp ? setPhoneTarget(selected) : setCallConfirm(selected)}
                      disabled={selectedIsQuickWlp ? !selectedPatientPhone : callingId === selected.id}
                      title={selectedIsQuickWlp ? (selectedPatientPhone ? "Show patient phone number" : "Phone number not available") : "Call patient"}
                    >
                      <span>{selectedIsQuickWlp && !selectedPatientPhone ? "Phone number not available" : callingId === selected.id ? "Calling..." : "Call patient"}</span>
                    </button>
                    {selectedHasPatientChart ? (
                      <button className="workbench-action-button secondary" onClick={() => onOpenPatient(selectedPatient.id, selectedPatient.customerId)}>Open chart</button>
                    ) : null}
                    {onOpenChat ? (
                      <button className="workbench-action-button secondary" disabled={selected.chat?.available !== true} title={selected.chat?.unavailable_message || undefined} onClick={() => onOpenChat(selectedPatient.id, selectedPatient.customerId)}>
                        Open conversation
                      </button>
                    ) : null}
                    {canNoShowSelected ? (
                      <button
                        className="workbench-action-button danger"
                        onClick={() => setNoShowConfirm(selected)}
                        disabled={noShowingId === selected.id}
                      >
                        <span>{noShowingId === selected.id ? "Saving..." : "Mark no-show"}</span>
                      </button>
                    ) : null}
                    {canCancelSelected ? (
                      <button
                        className="workbench-action-button danger"
                        onClick={() => setCancelConfirm(selected)}
                        disabled={cancellingId === selected.id}
                      >
                        <span>{cancellingId === selected.id ? "Cancelling..." : "Cancel"}</span>
                      </button>
                    ) : null}
                  </div>

                  {selectedHasLockedOutcomeNote ? (
                    <div className="workbench-note">Outcome actions unlock when the scheduled slot starts.</div>
                  ) : null}
                  {selectedIsQuickWlp && !selectedHasPatientChart ? (
                    <div className="workbench-note">Patient chart is not linked yet for this older Quick Consult.</div>
                  ) : null}
                </section>
              )}

            </div>
          ) : <div className="empty-state">Select an appointment</div>}
        </div>
      </div>
      {callConfirm && (
        <ConfirmationModal
          title="Call patient?"
          description="Join the meeting first, then call the patient so they can connect directly."
          confirmLabel="Call patient"
          onCancel={() => setCallConfirm(null)}
          onConfirm={callPatient}
          busy={Boolean(callingId)}
        />
      )}
      {phoneTarget && (
        <ConfirmationModal
          title={`Call ${phoneTarget.patient.name}`}
          description={(
            <>
              Use your phone to dial this number.
              <strong className="v2-confirm-phone">{phoneTarget.patient.phone}</strong>
            </>
          )}
          confirmLabel="Copy number"
          cancelLabel="Close"
          onCancel={() => setPhoneTarget(null)}
          onConfirm={copyPatientPhone}
        />
      )}
      {completeConfirm && (
        <ConfirmationModal
          title="Complete consultation?"
          description="Only mark the consultation complete when the video call has finished. This unlocks the outcome step."
          confirmLabel="Complete consultation"
          cancelLabel="Not yet"
          onCancel={() => setCompleteConfirm(null)}
          onConfirm={completeConsultation}
          busy={Boolean(completingId)}
        />
      )}
      {noShowConfirm && (
        <ConfirmationModal
          title="Mark no-show?"
          description="Use this only when the member did not attend. This cannot be undone from this screen."
          confirmLabel="Mark no-show"
          cancelLabel="Keep appointment"
          tone="danger"
          onCancel={() => setNoShowConfirm(null)}
          onConfirm={markNoShow}
          busy={Boolean(noShowingId)}
        />
      )}
      {cancelConfirm && (
        <ConfirmationModal
          title="Cancel consultation?"
          description="Cancellation means the appointment will not go ahead. It stays distinct from a no-show and offers the member a reschedule."
          confirmLabel="Cancel consultation"
          cancelLabel="Keep appointment"
          tone="danger"
          onCancel={() => setCancelConfirm(null)}
          onConfirm={cancelConsultation}
          busy={Boolean(cancellingId)}
        />
      )}
      <ActionToast message={callToast} icon={I.phone} />
      {ConsultOutcomeModal && (
        <ConsultOutcomeModal
          open={Boolean(outcomeTarget)}
          appointmentId={outcomeTarget?.id || ""}
          patientName={outcomeTarget?.patient?.name || ""}
          appointmentSource={outcomeTarget?.source || ""}
          onClose={() => setOutcomeTarget(null)}
          onSaved={async (_result, _outcome, nextAction) => {
            const appointment = outcomeTarget;
            if (nextAction === "PRESCRIBE") {
              if (appointment?.source === "quickwlp") {
                onPrescribeQuickWlp?.(appointment);
                return;
              }
              onPrescribeRx?.(appointment);
              return;
            }
            await loadAppointments();
          }}
        />
      )}
    </>
  );
}

window.DD_AppointmentsView = AppointmentsView;
