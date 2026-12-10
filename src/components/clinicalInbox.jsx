import InboxReviewActions from "./inboxReviewActions.jsx";
import * as React from "react";
import RefillMedicationContext from "./refillMedicationContext.jsx";
import { API_BASE, DOCTOR_ID } from "../config.js";
import { authFetch, fetchJson } from "../lib/authFetch.js";
import { clinicalTaskCategory, isDoctorClinicalTask } from "../lib/clinicalInboxSummary.js";

/* global React */
const { useEffect: useEffectI, useMemo: useMemoI, useState: useStateI } = React;

const GROUPS = [
  { key: "prescription_reconciliation", label: "Prescription record checks" },
  { key: "purchase_review", label: "Purchase review" },
  { key: "purchase_intake", label: "Patient details needed" },
  { key: "needs_prescription", label: "Needs prescription" },
  { key: "reissue", label: "Re-issue" },
  { key: "needs_outcome", label: "Needs outcome" },
  { key: "refill_review", label: "Refill review" },
  { key: "lab_results_ready", label: "Lab results ready" },
  { key: "message_needs_response", label: "Needs reply" },
];

const CATEGORY_COPY = {
  prescription_reconciliation: { label: "Prescription record check", reason: "An existing prescription was found for this patient. Check whether it covers this visit; do not issue a duplicate to clear the inbox.", closes: "Closed after the existing prescription is confirmed for this visit.", tone: "steady" },
  purchase_review: { label: "Purchase review", reason: "Review the medication purchased for this patient.", closes: "Closed after a doctor records approval.", tone: "critical" },
  purchase_intake: { label: "Patient details needed", reason: "The patient paid before completing intake. Enter their details after calling them to approve here, or request details on WhatsApp.", closes: "Closed once patient details are saved and a doctor approves the prescription.", tone: "steady" },
  needs_prescription: {
    label: "Needs prescription",
    queueLabel: "Issue prescription",
    reason: "This consultation still needs a medication decision. Check any later prescription before issuing another.",
    decision: "Review the chart, confirm medication choice, and issue the prescription if clinically appropriate.",
    closes: "Closed when the prescription is issued.",
    actionFallback: "Issue prescription",
    tone: "critical",
  },
  needs_outcome: {
    label: "Needs outcome",
    queueLabel: "Record outcome",
    reason: "The consultation is complete but no clinical outcome has been recorded for this cycle.",
    decision: "Record whether the patient continues existing treatment, needs a new prescription, is undecided, or is not eligible.",
    closes: "Closed when the outcome is saved.",
    actionFallback: "Record outcome",
    tone: "steady",
  },
  reissue: {
    label: "Re-issue",
    queueLabel: "Re-issue unpaid prescription",
    reason: "An unpaid prescription can still be clinically changed before payment.",
    decision: "Review the original prescription and issue a replacement with a documented reason.",
    closes: "Closed when the replacement is issued.",
    actionFallback: "Re-issue prescription",
    tone: "critical",
  },
  message_needs_response: {
    label: "Needs reply",
    queueLabel: "Needs reply",
    reason: "The patient sent a message and there is no newer doctor or care-team reply.",
    decision: "Read the message in context and reply from Chat.",
    closes: "Closed when you reply in the conversation.",
    actionFallback: "Reply to patient",
    tone: "steady",
  },
  refill_review: {
    label: "Refill review",
    queueLabel: "Review refill",
    reason: "A patient submitted a refill request that needs a doctor decision.",
    decision: "Review progress, side effects, and current medication before issuing the refill.",
    closes: "Closed when the refill prescription is issued.",
    actionFallback: "Issue refill prescription",
    tone: "steady",
  },
  lab_results_ready: {
    label: "Lab results ready",
    queueLabel: "Review lab results",
    reason: "A doctor-prescribed lab order now has its final report.",
    decision: "Open the signed report and review it through the current PDF workflow.",
    closes: "Task closure is not available from this dashboard yet.",
    actionFallback: "Download PDF",
    tone: "critical",
  },
};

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

function titleCase(value) {
  return String(value || "")
    .replace(/[_-]/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (char) => char.toUpperCase());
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

function formatQueueTime(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const dateKey = new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: "Asia/Dubai",
  }).format(date);
  const todayKey = new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: "Asia/Dubai",
  }).format(new Date());
  return new Intl.DateTimeFormat("en-US", dateKey === todayKey
    ? { hour: "numeric", minute: "2-digit", timeZone: "Asia/Dubai" }
    : { month: "short", day: "numeric", timeZone: "Asia/Dubai" }
  ).format(date);
}

function asArray(value) {
  return Array.isArray(value) ? value.filter(Boolean) : [];
}

function patientInitials(name) {
  const parts = String(name || "Patient").trim().split(/\s+/).filter(Boolean);
  return `${parts[0]?.[0] || "P"}${parts[1]?.[0] || ""}`;
}

function taskCopy(task) {
  return CATEGORY_COPY[task?.category] || CATEGORY_COPY.needs_prescription;
}

function sourceLabel(task) {
  const source = String(task?.source || "").toLowerCase();
  if (source === "quickwlp" || source === "quick_wlp") return "Quick Consult";
  if (source === "rx") return "Lifestyle Rx";
  return titleCase(task?.source || "Clinical");
}

function sourceMeta(task) {
  const source = String(task?.source || "").toLowerCase();
  if (source === "rx") return "Rx";
  if (source === "quickwlp" || source === "quick_wlp") return "Quick Consult";
  return titleCase(task?.source || "");
}

function lifecycleForTask(task) {
  const category = String(task?.category || "").toLowerCase();
  if (category === "lab_results_ready") {
    return [
      { label: "Prescribed", meta: "Doctor request created", state: "done" },
      { label: "Booked", meta: "Patient completed checkout", state: "done" },
      { label: "Results ready", meta: formatDateTime(task?.occurredAt) || "Report available", state: "current" },
      { label: "Follow-up", meta: "To be decided", state: "pending" },
    ];
  }
  const isNeedsPrescription = category === "needs_prescription";
  const isNeedsOutcome = category === "needs_outcome";
  const isReissue = category === "reissue";
  const isRefill = category === "refill_review";
  const isMessage = category === "message_needs_response";
  const when = formatDateTime(task?.occurredAt);

  if (category === "prescription_reconciliation") {
    return [
      { label: "Consultation", meta: "Completed", state: "done" },
      { label: "Prescription", meta: task.raw.record_issue ? "Patient link needs checking" : "Existing prescription found", state: task.raw.record_issue ? "current" : "done" },
      { label: "Visit link", meta: "Confirmation needed", state: "current" },
    ];
  }
  if (category === "purchase_review" || category === "purchase_intake") {
    const missingIntake = category === "purchase_intake";
    return [
      { label: "Purchase", meta: "Paid", state: "done" },
      ...(task.raw.delivered_at ? [{ label: "Delivery", meta: "Already delivered", state: "done" }] : []),
      { label: "Patient details", meta: missingIntake ? "Incomplete" : "Submitted", state: missingIntake ? "current" : "done" },
      { label: "Prescription review", meta: missingIntake ? "Awaiting patient details" : "Doctor decision needed", state: missingIntake ? "pending" : "current" },
    ];
  }
  if (isMessage) {
    return [
      { label: "Received", meta: when || "Patient message", state: "done" },
      { label: "Doctor reply", meta: "Reply from the conversation", state: "current" },
      { label: "Resolved", meta: "After a reply or no-reply decision", state: "pending" },
    ];
  }
  if (isRefill) {
    return [
      { label: "Request", meta: when || "Patient submitted", state: "done" },
      { label: "Clinical review", meta: "Doctor decision needed", state: "current" },
      { label: "Prescription", meta: "Pending", state: "pending" },
      { label: "Fulfilment", meta: "Pending", state: "pending" },
    ];
  }
  return [
    {
      label: "Consultation",
      meta: "Completed",
      state: "done",
    },
    {
      label: "Outcome",
      meta: isNeedsOutcome ? "Not recorded" : "Recorded",
      state: isNeedsOutcome ? "current" : "done",
    },
    {
      label: "Prescription",
      meta: isReissue ? "Issued, unpaid · replaceable" : isNeedsPrescription ? "Not linked to this visit" : "Decision needed",
      state: isReissue || isNeedsPrescription ? "current" : "pending",
    },

  ];
}

function ClinicalLifecycleStrip({ task }) {
  const ClinicalThread = window.DD_UI.ClinicalThread;
  return <ClinicalThread steps={lifecycleForTask(task)} layout="horizontal" />;
}

function memberMeta(task) {
  return [
    task?.patientAge ? `${task.patientAge}y` : "",
    task?.patientSex,
    task?.track,
    sourceMeta(task),
  ].filter(Boolean).join(" · ");
}

function mapClinicalTask(item) {
  const patient = item.patient || {};
  const patientName = patient.name || item.patient_name || "Unknown patient";
  return {
    id: item.id || `${item.category || item.type}:${item.source_id || item.refill_request_id || item.appointment_id}`,
    category: clinicalTaskCategory(item),
    type: item.type || "",
    priority: item.priority || "Review",
    title: item.title || "Clinical task",
    action: String(item.action || "").toUpperCase(),
    actionLabel: item.action_label || item.actionLabel || "Review",
    patientName,
    initials: patient.initials || patientInitials(patientName),
    phone: patient.phone || item.phone || "",
    email: patient.email || item.email || "",
    patientAge: patient.age || item.age || "",
    patientSex: titleCase(patient.sex || item.sex || ""),
    patientId: item.patient_id || patient.id || "",
    customerId: item.customer_id || patient.customer_id || "",
    appointmentId: item.appointment_id || "",
    sourceId: item.source_id || "",
    channelId: item.channel_id || item.channelId || "",
    quickWlpLeadId: item.quickwlp_lead_id || item.quickWlpLeadId || "",
    doctorId: item.doctor_id || DOCTOR_ID,
    refillRequestId: item.refill_request_id || "",
    labRequestId: item.lab_request_id || "",
    orderId: item.order_id || "",
    reportUrl: item.report_url || "",
    trackKey: item.track_key || "weight-loss",
    track: item.track || "",
    source: String(item.source || "").toLowerCase(),
    service: item.service || "",
    occurredAt: item.occurred_at || item.created_at || "",
    summary: item.summary || "",
    detail: item.detail || "",
    raw: item,
  };
}

function TaskRow({ task, selected, onSelect }) {
  return (
    <button className={`clinical-task-row${selected ? " selected" : ""}`} onClick={() => onSelect(task.id)}>
      <span className="clinical-task-main">
        <strong>{task.patientName}</strong>
        <em>{task.summary || task.title}</em>
      </span>
      <time>{formatQueueTime(task.occurredAt) || "Time unavailable"}</time>
    </button>
  );
}

function PatientCallButton({ name, phone }) {
  const dialogRef = React.useRef(null);
  const buttonRef = React.useRef(null);
  const titleId = React.useId();
  const number = String(phone || "").trim();
  const { I } = window.DD_UI;

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className="clinical-secondary-action clinical-call-button"
        onClick={() => dialogRef.current?.showModal()}
        disabled={!number}
        title={number ? `Show ${name}'s phone number` : "Phone number unavailable"}
        aria-haspopup="dialog"
      >
        {I.phone} Call
      </button>
      <dialog ref={dialogRef} className="clinical-call-dialog" aria-labelledby={titleId} onClose={() => buttonRef.current?.focus()}>
        <div className="clinical-call-dialog-head">
          <h2 id={titleId}>Call {name}</h2>
          <button type="button" className="icon-btn" aria-label="Close phone number" onClick={() => dialogRef.current?.close()}>
            {I.x}
          </button>
        </div>
        <p className="clinical-call-number">{number}</p>
        <p className="clinical-call-hint">Use this number to call the patient.</p>
      </dialog>
    </>
  );
}

function TaskDetail({ onResolved, onRefresh, task, onOpenPatient, onOpenChat, onOpenContextChat, onPrescribeRx, onPrescribeQuickWlp, onRecordOutcome, onDismissRefill, refillActionId }) {
  const { I, Avatar, StatusChip, ClinicalContextBanner } = window.DD_UI;
  if (!task) {
    return (
      <div className="clinical-inbox-empty-detail">
        <div className="clinical-inbox-empty-icon">{I.shieldCheck}</div>
        <strong>No task selected</strong>
        <p>Select a task to see the exact clinical decision and next action.</p>
      </div>
    );
  }

  const isQuickWlp = task.action === "PRESCRIBE_QUICK_WLP" || task.source === "quickwlp" || task.source === "quick_wlp";
  const canOpenPatient = Boolean(task.patientId);
  const canOpenChat = !isQuickWlp && Boolean(task.patientId || task.channelId);
  const copy = taskCopy(task);
  const actionLabel = task.actionLabel || copy.actionFallback;
  const rawPatient = task.raw?.patient || {};
  const allergies = asArray(rawPatient.allergies || task.raw?.allergies);
  const conditions = asArray(rawPatient.conditions || task.raw?.conditions);
  const currentMedication = asArray(rawPatient.medications || task.raw?.medications)
    .map((item) => typeof item === "string" ? item : item?.name || item?.title)
    .find(Boolean) || "Not listed";
  const primaryAction = () => {
    if (task.action === "REVIEW_LAB_RESULTS" || task.category === "lab_results_ready") {
      return downloadLabReport(task.reportUrl).catch((err) => window.alert(err.message));
    }
    if (task.action === "RECORD_CONSULT_OUTCOME" || task.category === "needs_outcome") {
      return onRecordOutcome?.(task);
    }
    if (task.action === "REPLY_TO_PATIENT" || task.category === "message_needs_response") {
      return onOpenContextChat?.(task);
    }
    if (task.action === "REISSUE_PRESCRIPTION" || task.action === "AMEND_PRESCRIPTION" || task.category === "reissue") {
      return onPrescribeRx?.(task);
    }
    if (task.action === "PRESCRIBE_REFILL" || task.category === "refill_review") {
      return onPrescribeRx?.(task);
    }
    if (task.action === "PRESCRIBE_QUICK_WLP" || isQuickWlp) {
      return onPrescribeQuickWlp?.(task);
    }
    if (task.action === "PRESCRIBE_RX" || task.category === "needs_prescription") {
      return onPrescribeRx?.(task);
    }
    if (canOpenPatient) return onOpenPatient?.(task.patientId, task.customerId);
    return undefined;
  };

  return (
    <aside className="clinical-inbox-detail">
      <div className="clinical-detail-head">
        <Avatar initials={task.initials} name={task.patientName} size="lg" />
        <div className="clinical-detail-patient">
          <div className="clinical-detail-title">
            <h2>{task.patientName}</h2>
            <PatientCallButton key={task.id} name={task.patientName} phone={task.phone} />
          </div>
          <p>{[task.phone, memberMeta(task)].filter(Boolean).join(" · ")}</p>
        </div>
      </div>

      <div className="clinical-detail-status">
        <StatusChip label={actionLabel} tone={copy.tone === "critical" ? "risk" : task.category === "message_needs_response" ? "reply" : "active"} />
      </div>

      <section className="clinical-decision-summary">
        <span>{task.raw.inbox_queue === "earlier" ? "Earlier work / record check" : "Decision needed"}</span>
        <h3>{task.summary || task.title}</h3>
        <p>{task.raw.queue_reason || task.raw.record_issue || copy.reason}</p>
        <p>{copy.closes}</p>
      </section>

      <InboxReviewActions key={task.id} task={task} onResolved={onResolved} onRefresh={onRefresh} />

      <section className="clinical-detail-section">
        <div className="clinical-detail-label">Clinical thread</div>
        <ClinicalLifecycleStrip task={task} />
      </section>

      <ClinicalContextBanner allergies={allergies} conditions={conditions} label="Safety" always />

      <section className="clinical-detail-section clinical-detail-context">
        <div className="clinical-detail-label">Patient context</div>
        <dl className="clinical-detail-facts">
          <div><dt>Service</dt><dd>{task.service || task.track || "Not available"}</dd></div>
          <div><dt>Entered queue</dt><dd>{formatDateTime(task.occurredAt) ? `${formatDateTime(task.occurredAt)} · Dubai` : "Not available"}</dd></div>
          <div><dt>Source</dt><dd>{sourceLabel(task)}</dd></div>
          {task.category !== "refill_review" ? <div><dt>Current medication</dt><dd>{currentMedication}</dd></div> : null}
        </dl>
      </section>

      {task.category === "refill_review" ? <RefillMedicationContext context={task.raw?.medication_context} /> : null}

      <div className="clinical-detail-actions">
        {!task.category.startsWith("purchase_") && task.category !== "prescription_reconciliation" && <button className="clinical-primary-action" onClick={primaryAction} disabled={!actionLabel}>
          {actionLabel}
        </button>}
        {task.category === "needs_prescription" && <button className="clinical-secondary-action" onClick={() => onRecordOutcome?.(task)}>Record a different outcome</button>}
        {canOpenPatient && (
          <button className="clinical-secondary-action" onClick={() => onOpenPatient?.(task.patientId, task.customerId)}>
            Open chart
          </button>
        )}
        {canOpenChat && (
          <button
            className="clinical-secondary-action"
            onClick={() => {
              if (onOpenContextChat) {
                onOpenContextChat(task);
                return;
              }
              onOpenChat?.(task.patientId, task.channelId);
            }}
          >
            Open conversation
          </button>
        )}
        {task.category === "refill_review" && (
          <button
            className="clinical-secondary-action"
            onClick={() => onDismissRefill?.(task)}
            disabled={refillActionId === task.refillRequestId}
          >
            {refillActionId === task.refillRequestId ? "Saving..." : "No refill needed"}
          </button>
        )}
      </div>
    </aside>
  );
}

function ClinicalInboxView({ onOpenPatient, onOpenChat, onPrescribeRx, onPrescribeQuickWlp, inbox, initialCategory = "" }) {
  const { Topbar, ConfirmationModal, ActionToast } = window.DD_UI;
  const PatientChatDrawer = window.DD_PatientChatDrawer;
  const ConsultOutcomeModal = window.DD_ConsultOutcomeModal;
  const tasks = useMemoI(() => inbox.tasks.map(mapClinicalTask).filter(isDoctorClinicalTask), [inbox.tasks]);
  const { loading, error } = inbox;
  const [selectedId, setSelectedId] = useStateI(null);
  const [search, setSearch] = useStateI("");

  const [chatTask, setChatTask] = useStateI(null);
  const [outcomeTask, setOutcomeTask] = useStateI(null);

  const [refillActionId, setRefillActionId] = useStateI("");
  const [expandedGroups, setExpandedGroups] = useStateI({});
  const [dismissTask, setDismissTask] = useStateI(null);
  const [actionError, setActionError] = useStateI("");
  const [actionToast, setActionToast] = useStateI("");
  const [queue, setQueue] = useStateI(initialCategory === "earlier" ? "earlier" : "current");
  const [categoryFilter, setCategoryFilter] = useStateI(initialCategory === "earlier" ? "" : initialCategory);

  useEffectI(() => {
    setQueue(initialCategory === "earlier" ? "earlier" : "current");
    setCategoryFilter(GROUPS.some((group) => group.key === initialCategory) ? initialCategory : "");
  }, [initialCategory]);

  const dismissRefillReview = async (task) => {
    const refillRequestId = task?.refillRequestId || task?.sourceId;
    if (!refillRequestId) return;

    setRefillActionId(refillRequestId);
    setActionError("");
    try {
      await fetchJson(`${API_BASE}/doctor/rx/refill-requests/${encodeURIComponent(refillRequestId)}/mark-not-needed`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          doctor_id: DOCTOR_ID,
          reason: "NO_REFILL_NEEDED",
        }),
      });
      const nextTasks = tasks.filter((item) => item.refillRequestId !== refillRequestId);

      setSelectedId((selected) => nextTasks.some((item) => item.id === selected) ? selected : nextTasks[0]?.id || null);

      inbox.refresh();
      setActionToast("Refill request closed as no refill needed");
      window.setTimeout(() => setActionToast(""), 3200);
    } catch (err) {
      setActionError(err?.message || "Could not close the refill request. Nothing changed.");
    } finally {
      setRefillActionId("");
      setDismissTask(null);
    }
  };

  const queueTasks = tasks.filter(task => (task.raw.inbox_queue || "current") === queue);
  const activeTasks = categoryFilter ? queueTasks.filter(task => task.category === categoryFilter) : queueTasks;
  const queueCounts = (queue === "earlier" ? inbox.earlier_counts : inbox.current_counts) || {};
  const queueTotal = categoryFilter ? queueCounts[categoryFilter] ?? activeTasks.length : Object.values(queueCounts).reduce((sum, count) => sum + Number(count), 0) || activeTasks.length;

  const visibleTasks = useMemoI(() => {
    const query = search.trim().toLowerCase();
    return activeTasks.filter((task) => {
      if (!query) return true;
      return [task.patientName, task.phone, task.email, task.title, task.track, task.summary].filter(Boolean).join(" ").toLowerCase().includes(query);
    });
  }, [activeTasks, search]);

  const groupedTasks = useMemoI(() => GROUPS.map((group) => ({
    ...group,
    tasks: visibleTasks.filter((task) => task.category === group.key),
  })).filter((group) => group.tasks.length), [visibleTasks]);

  const selected = visibleTasks.find((task) => task.id === selectedId) || visibleTasks[0] || null;
  const selectedGroup = GROUPS.find((group) => group.key === categoryFilter);
  return (
    <div className="screen clinical-inbox-screen fade-in">
      <Topbar
        title="Clinical inbox"
        subtitle={inbox.chat_tasks?.status === 'unavailable' ? "Chat task count unknown; available work shown below." : loading ? (activeTasks.length ? "Refreshing clinical work…" : "Loading clinical work…") : `${queueTotal} ${queue === "earlier" ? "earlier tasks and record checks" : `current task${queueTotal === 1 ? "" : "s"}`}.`}
        search={search}
        onSearch={setSearch}
        searchPlaceholder="Search tasks or patients"
      />

      <div className="clinical-inbox-queues" role="group" aria-label="Inbox work queue">
        <button type="button" aria-pressed={queue === "current"} onClick={() => { setQueue("current"); setCategoryFilter(""); }}>Current work</button>
        <button type="button" aria-pressed={queue === "earlier"} onClick={() => { setQueue("earlier"); setCategoryFilter(""); }}>Earlier work &amp; record checks</button>
        <details><summary>How this inbox works</summary>
          <p><strong>Needs prescription:</strong> prescribe from the selected visit, or record its outcome. When a prescription already exists, use the record check instead of prescribing again.</p>
          <p><strong>Needs reply:</strong> open the conversation and reply, or select No reply needed after reviewing it. Earlier messages are not new requests.</p>
          <p><strong>Purchase review:</strong> a paid medication order needs a prescription decision. Review the purchased medication and any uploaded prescription. Approve issues a prescription for this paid order without another payment.</p>
          <p><strong>Earlier work:</strong> unresolved activity older than 30 days, delivered orders with missing review records, and prescriptions needing a visit link. These remain open; moving them here does not approve or close them.</p>
        </details>
      </div>
      <div className="clinical-inbox-layout">
        <div className="clinical-inbox-list">
          <p className="clinical-inbox-queue-explanation">{queue === 'earlier' ? 'Earlier activity and record checks. Review what was already done before taking a new clinical action.' : 'Current requests and recent consultations. Earlier messages, consultation records and delivered purchases are kept separately.'}</p>
          {error && (
            <div className="clinical-inbox-warning">
              Could not load {error}. Please refresh and try again.
            </div>
          )}
          {inbox.chat_tasks?.status === 'unavailable' ? (
            <div className="clinical-inbox-warning" role="alert">
              Chat tasks unavailable. Counts are unknown. Other clinical work is available.
              <button type="button" className="clinical-secondary-action" onClick={inbox.refresh} disabled={loading}>Retry chat tasks</button>
            </div>
          ) : null}
          {actionError ? <div className="clinical-inbox-warning" role="alert">{actionError}</div> : null}

          {selectedGroup ? (
            <div className="clinical-inbox-active-filter" role="status">
              <span>Showing {selectedGroup.label.toLowerCase()}</span>
              <button type="button" onClick={() => setCategoryFilter("")}>Show all tasks</button>
            </div>
          ) : null}

          <div className="clinical-task-list">
            {loading && !activeTasks.length ? (
              <div className="clinical-inbox-empty">Loading clinical tasks...</div>
            ) : groupedTasks.length ? (
              groupedTasks.map((group) => {
                const expanded = Boolean(expandedGroups[group.key]);
                const rows = expanded ? group.tasks : group.tasks.slice(0, 5);
                return (
                  <section className="clinical-task-group" key={group.key}>
                    <div className="clinical-task-group-head">
                      <span>{group.label}</span>
                      <strong>{group.tasks.length}</strong>
                    </div>
                    {rows.map((task) => (
                      <TaskRow key={task.id} task={task} selected={selected?.id === task.id} onSelect={setSelectedId} />
                    ))}
                    {group.tasks.length > 5 ? (
                      <button type="button" className="clinical-task-group-more" onClick={() => setExpandedGroups((current) => ({ ...current, [group.key]: !expanded }))}>
                        {expanded ? "Show fewer" : `Show all ${group.tasks.length}`}
                      </button>
                    ) : null}
                  </section>
                );
              })
            ) : (
              <div className="clinical-inbox-empty">
                {activeTasks.length ? "No clinical work matches this search." : "No outstanding clinical work"}
              </div>
            )}
          </div>
        </div>

        <TaskDetail
          task={selected}
          onOpenPatient={onOpenPatient}
          onOpenChat={onOpenChat}
          onOpenContextChat={setChatTask}
          onRecordOutcome={setOutcomeTask}
          onResolved={inbox.resolveTask}
          onRefresh={inbox.refresh}
          onPrescribeRx={onPrescribeRx}
          onPrescribeQuickWlp={onPrescribeQuickWlp}
          onDismissRefill={setDismissTask}
          refillActionId={refillActionId}
        />
      </div>
      {ConsultOutcomeModal && (
        <ConsultOutcomeModal
          open={Boolean(outcomeTask)}
          appointmentId={outcomeTask?.appointmentId || outcomeTask?.sourceId || ""}
          patientName={outcomeTask?.patientName || ""}
          appointmentSource={outcomeTask?.source || ""}
          onClose={() => setOutcomeTask(null)}
          onSaved={(_result, _outcome, nextAction) => {
            const task = outcomeTask;
            if (nextAction === "PRESCRIBE") {
              if (task?.source === "quickwlp" || task?.source === "quick_wlp") {
                onPrescribeQuickWlp?.(task);
                return;
              }
              onPrescribeRx?.(task);
              return;
            }
            inbox.refresh();
          }}
        />
      )}
      {PatientChatDrawer && (
        <PatientChatDrawer
          open={Boolean(chatTask)}
          patientId={chatTask?.patientId || ""}
          customerId={chatTask?.customerId || ""}
          channelId={chatTask?.channelId || ""}
          patientName={chatTask?.patientName || ""}
          onClose={() => setChatTask(null)}
          onOpenPatient={(id, customerId) => {
            setChatTask(null);
            onOpenPatient?.(id || chatTask?.patientId, customerId || chatTask?.customerId);
          }}
          onPrescribe={onPrescribeRx}
        />
      )}
      <ConfirmationModal
        open={Boolean(dismissTask)}
        title="Mark no refill needed?"
        description={`${dismissTask?.patientName || "This patient"}'s request will leave the queue for everyone. It can only return through a new refill request.`}
        confirmLabel="Mark no refill needed"
        tone="danger"
        busy={Boolean(refillActionId)}
        onConfirm={() => dismissRefillReview(dismissTask)}
        onCancel={() => setDismissTask(null)}
      />
      <ActionToast message={actionToast} />
    </div>
  );
}

window.DD_ClinicalInboxView = ClinicalInboxView;
