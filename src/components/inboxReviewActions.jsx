import { useEffect, useRef, useState } from 'react';
import { API_BASE, DOCTOR_ID } from '../config.js';
import { authFetch, fetchJson } from '../lib/authFetch.js';
import {
  buildCompleteIntakePayload,
  formatPurchaseIntakeError,
  initialIntakeSelection,
  memberFieldsForSelection,
} from '../lib/purchaseIntakeCompletion.js';

export default function InboxReviewActions({ task, onResolved, onRefresh }) {
  const [note, setNote] = useState('');
  const [reviewDob, setReviewDob] = useState('');
  const [needsRefresh, setNeedsRefresh] = useState(false);
  const waitingForInfo = task.raw?.review_status === 'INFO_REQUESTED';
  const [prescriptionId, setPrescriptionId] = useState(task.raw?.related_prescriptions?.length === 1 ? task.raw.related_prescriptions[0].prescription_id : '');
  const [busy, setBusy] = useState(false);
  const [intakeAction, setIntakeAction] = useState('');
  const [error, setError] = useState('');
  const [whatsappError, setWhatsappError] = useState('');
  const [requestStatus, setRequestStatus] = useState(null);
  const [intakeContext, setIntakeContext] = useState(null);
  const [loadingContext, setLoadingContext] = useState(false);
  const [selectedPatientId, setSelectedPatientId] = useState('');
  const [lockedToMember, setLockedToMember] = useState(false);
  const [patientName, setPatientName] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [gender, setGender] = useState('');
  const requestingIntake = useRef(false);
  const intakeStatus = ['DELIVERED', 'READ'].includes(task.raw?.intake_whatsapp_status)
    ? task.raw.intake_whatsapp_status : requestStatus || task.raw?.intake_whatsapp_status;
  const evidence = task.raw?.related_prescriptions || [];
  const purchase = task.category === 'purchase_review';
  const intake = task.category === 'purchase_intake';

  useEffect(() => {
    if (!intake || !task.orderId) return undefined;
    let active = true;
    setLoadingContext(true);
    fetchJson(`${API_BASE}/doctor/purchase-reviews/${encodeURIComponent(task.orderId)}/intake-context?doctor_id=${encodeURIComponent(DOCTOR_ID)}`)
      .then((ctx) => {
        if (!active) return;
        setIntakeContext(ctx);
        const initial = initialIntakeSelection(ctx, task);
        setSelectedPatientId(initial.selectedPatientId);
        setLockedToMember(initial.lockedToMember);
        setPatientName(initial.name);
        setDateOfBirth(initial.dateOfBirth);
        setGender(initial.gender);
      })
      .catch(() => {
        if (!active) return;
        setIntakeContext(null);
      })
      .finally(() => {
        if (active) setLoadingContext(false);
      });
    return () => { active = false; };
  }, [intake, task]);

  if (!purchase && !intake && !evidence.length) return task.raw?.record_issue ? <section className="clinical-detail-section"><h3>Patient record verification needed</h3><p>The care team must verify the member identity and link the existing records. A prescription on the same account may belong to another person. Do not issue a duplicate to clear this entry.</p></section> : null;

  const members = Array.isArray(intakeContext?.members) ? intakeContext.members : [];
  const selectedMember = members.find((m) => m.patient_id === selectedPatientId) || null;
  const reviewVersion = intakeContext?.review_version ?? task.raw.review_version;

  const onSelectMember = (nextPatientId) => {
    setSelectedPatientId(nextPatientId);
    setError('');
    const member = members.find((m) => m.patient_id === nextPatientId) || null;
    const fields = memberFieldsForSelection(member);
    setPatientName(fields.name);
    setDateOfBirth(fields.dateOfBirth);
    setGender(fields.gender);
  };

  const submitDoctorIntake = async (approveOrder) => {
    if (busy) return;
    setError('');
    const built = buildCompleteIntakePayload({
      doctorId: DOCTOR_ID,
      reviewVersion,
      selectedPatientId,
      selectedMember,
      name: patientName,
      dateOfBirth,
      gender,
      approve: approveOrder,
    });
    if (!built.ok) {
      setError(built.error);
      return;
    }
    setBusy(true);
    setIntakeAction(approveOrder ? 'approve' : 'save');
    try {
      const result = await fetchJson(`${API_BASE}/doctor/purchase-reviews/${encodeURIComponent(task.orderId)}/complete-intake`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(built.payload),
      });
      if (result.status === 'PATIENT_MATCH_REQUIRED') {
        onResolved?.(task.id); onRefresh?.();
      } else if (approveOrder) {
        onResolved?.(task.id);
      } else {
        onRefresh?.();
      }
    } catch (err) {
      setError(formatPurchaseIntakeError(err.message));
      if (err.message === 'order_already_has_prescription') onResolved?.(task.id);
    } finally {
      setBusy(false);
      setIntakeAction('');
    }
  };

  const requestIntake = async () => {
    if (requestingIntake.current || intakeStatus || !task.raw?.intake_whatsapp_enabled) return;
    requestingIntake.current = true;
    setBusy(true); setWhatsappError('');
    try {
      const result = await fetchJson(`${API_BASE}/doctor/purchase-reviews/${encodeURIComponent(task.orderId)}/request-intake`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ doctor_id: DOCTOR_ID, version: reviewVersion })
      });
      setRequestStatus(result.status || 'CHECK_REQUIRED');
    } catch (err) {
      const messages = {
        intake_customer_phone_missing: 'The paid order has no valid contact number. Ask CX to verify it.',
        intake_whatsapp_unavailable: 'WhatsApp requests are not available yet. Ask CX to help the customer.',
        purchase_review_changed: 'This order has changed. Refresh the inbox before continuing.',
        purchase_intake_unavailable: 'Intake may already be complete. Refresh the inbox.',
        purchase_review_unavailable: 'This order is no longer available for review. Refresh the inbox.'
      };
      setWhatsappError(messages[err.message] || 'Could not confirm the request. Refresh the inbox to check its saved status before trying again.');
      if (!messages[err.message]) setRequestStatus('CHECK_REQUIRED');
    } finally { requestingIntake.current = false; setBusy(false); }
  };
  const openDocument = async () => {
    setError('');
    try {
      const response = await authFetch(`${API_BASE}/doctor/purchase-reviews/${encodeURIComponent(task.orderId)}/document?doctor_id=${encodeURIComponent(DOCTOR_ID)}`);
      if (!response.ok) throw new Error('Could not open the prescription');
      const url = URL.createObjectURL(await response.blob());
      window.open(url, '_blank', 'noopener');
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (err) { setError(err.message); }
  };
  const decide = async (action) => {
    if (busy || needsRefresh || !note.trim()) return;
    setBusy(true); setError('');
    try {
      await fetchJson(`${API_BASE}/doctor/purchase-reviews/${encodeURIComponent(task.orderId)}/decision`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ doctor_id: DOCTOR_ID, version: task.raw.review_version, action, note: note.trim() })
      });
      onRefresh?.();
      if (['reject','no_answer'].includes(action)) onResolved?.(task.id);
      setNote('');
    } catch (err) {
      setError(`${err.message}. Refresh this order to check its saved status before trying again.`);
      setNeedsRefresh(true);
    } finally { setBusy(false); }
  };
  const approve = async () => {
    if (busy) return;
    setBusy(true); setError('');
    try {
      await fetchJson(`${API_BASE}/doctor/purchase-reviews/${encodeURIComponent(task.orderId)}/approve`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ doctor_id: DOCTOR_ID, version: task.raw.review_version, ...(reviewDob ? { date_of_birth: reviewDob } : {}) })
      });
      onResolved?.(task.id);
    } catch (err) {
      const messages = {
        prescription_pdf_configuration_required: 'The doctor signing details are unavailable. The prescription has not been approved. Please ask the clinic administrator to check them.',
        order_already_has_prescription: 'This order already has a prescription. Refreshing the inbox.',
        purchase_review_changed: 'This review changed. Refresh the inbox before trying again.',
        patient_profile_incomplete: 'Patient details are incomplete. Enter the missing date of birth here, or complete any other missing details in the chart.',
        invalid_patient_date_of_birth: 'Enter a valid date of birth for a patient aged 18 or older.'
      };
      setError(messages[err.message] || err.message);
      if (err.message === 'order_already_has_prescription') onResolved?.(task.id);
    }
    finally { setBusy(false); }
  };
  const submit = async event => {
    event.preventDefault();
    if (!prescriptionId || busy) return;
    setBusy(true); setError('');
    try {
      const path = `/doctor/appointments/${encodeURIComponent(task.appointmentId)}/resolve-prescription`;
      await fetchJson(`${API_BASE}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({
        doctor_id: DOCTOR_ID, note: note.trim() || 'Doctor reviewed the existing prescription and confirmed it covers this consultation; no additional prescription is needed.', prescription_id: prescriptionId
      }) });
      onResolved?.(task.id);
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };
  return <section className="clinical-detail-section inbox-review-form">
    <h3>{intake ? 'Complete patient intake' : purchase ? 'Purchased medication' : 'Later prescription found'}</h3>
    {(purchase || intake) && <p><strong>Order {task.orderId}</strong> · {task.raw.doctor_id ? 'Assigned to your care' : 'Shared review queue'}</p>}
    {(purchase || intake) && <p>Paid on {new Date(task.occurredAt).toLocaleDateString('en-GB', { timeZone: 'Asia/Dubai' })}. This is the original payment date, not a new request.</p>}
    {(purchase || intake) && <ul>{(task.raw.items || []).map((item, index) => <li key={index}>{item.name}{item.quantity != null ? ` · Quantity: ${item.quantity}` : ''}</li>)}</ul>}
    {intake ? <>
      <p>Enter the patient details collected on your call to save them against this paid order and approve the prescription for Pharmacy, or send the customer a WhatsApp intake link.</p>
      {(task.raw.delivered_at || intakeContext?.delivered_at) && <p role="note">This order was already delivered. Check its existing prescription records first; do not create a duplicate simply to clear this task.</p>}
      <form onSubmit={(event) => { event.preventDefault(); submitDoctorIntake(true); }}>
        {members.length > 0 && (
          <label>
            Patient on account
            <select
              value={selectedPatientId}
              onChange={(event) => onSelectMember(event.target.value)}
              disabled={busy || (lockedToMember && members.length <= 1)}
            >
              {!lockedToMember && <option value="">Match by name and mobile / ask Ops</option>}
              {members.map((member) => (
                <option key={member.patient_id} value={member.patient_id}>
                  {member.name || 'Unnamed member'}{member.date_of_birth ? ` · DOB ${member.date_of_birth}` : ''}{member.missing_fields?.length ? ' (details incomplete)' : ''}
                </option>
              ))}
            </select>
          </label>
        )}
        <label>
          Full name
          <input
            type="text"
            value={patientName}
            onChange={(event) => setPatientName(event.target.value)}
            placeholder="Patient full name"
            disabled={busy || loadingContext}
            required
          />
        </label>
        <label>
          Date of birth (DD/MM/YYYY)
          <input
            type="text"
            inputMode="numeric"
            value={dateOfBirth}
            onChange={(event) => setDateOfBirth(event.target.value)}
            placeholder="DD/MM/YYYY"
            disabled={busy || loadingContext}
            required
          />
        </label>
        <label>
          Gender
          <select
            value={gender}
            onChange={(event) => setGender(event.target.value)}
            disabled={busy || loadingContext}
            required
          >
            <option value="">Select gender</option>
            <option value="female">Female</option>
            <option value="male">Male</option>
            <option value="other">Other</option>
          </select>
        </label>
        {error && <p role="alert">{error}</p>}
        <div className="inbox-intake-actions">
          <button type="submit" className="clinical-primary-action" disabled={busy || loadingContext}>
            {intakeAction === 'approve' ? 'Saving & approving…' : 'Save details & approve'}
          </button>
          <button
            type="button"
            className="clinical-secondary-action"
            disabled={busy || loadingContext}
            onClick={() => submitDoctorIntake(false)}
          >
            {intakeAction === 'save' ? 'Saving…' : 'Save details only'}
          </button>
        </div>
      </form>
      <div className="inbox-intake-whatsapp">
        <p>Or ask the patient to submit their own details on WhatsApp. They return to this paid order—no new booking or payment.</p>
        {whatsappError && <p role="alert">{whatsappError}</p>}
        {intakeStatus ? <p role="status">{intakeStatus === 'READ' ? 'WhatsApp delivered · Read' : intakeStatus === 'DELIVERED' ? 'WhatsApp delivered' : intakeStatus === 'SENT' ? 'WhatsApp sent · Delivery not yet confirmed' : 'Request needs checking. Ask CX to check WhatsApp before sending again.'}</p> : <>
          <button type="button" className="clinical-secondary-action" disabled={busy || !task.raw?.intake_whatsapp_enabled} onClick={requestIntake}>{busy && !intakeAction ? 'Sending…' : 'Request details on WhatsApp'}</button>
          {!task.raw?.intake_whatsapp_enabled && <p>WhatsApp requests are not available yet. Ask CX to help the customer complete their existing purchase confirmation page.</p>}
        </>}
      </div>
    </> : purchase ? <>
      <p>Review the purchased medication and patient before approving. Approve creates the prescription against this paid order; it does not take another payment.</p>
      {task.raw.delivered_at && <p role="note">This order was already delivered. Check its existing prescription records first; do not create a duplicate simply to clear this task.</p>}
      {task.raw.has_document && <button type="button" className="clinical-secondary-action" onClick={openDocument}>View uploaded prescription</button>}
      {error && <p role="alert">{error}</p>}
      {!task.raw.patient_date_of_birth && <label>Missing date of birth (DD/MM/YYYY)
        <input type="text" inputMode="numeric" placeholder="DD/MM/YYYY" value={reviewDob} onChange={e => setReviewDob(e.target.value)} disabled={busy || needsRefresh || waitingForInfo} />
      </label>}
      <button className="clinical-primary-action" type="button" disabled={busy || needsRefresh || waitingForInfo || (!task.raw.patient_date_of_birth && !reviewDob)} onClick={approve}>{busy ? 'Approving…' : 'Approve'}</button>
    </> : <form onSubmit={submit}>
        <p>This visit is still open. Confirm whether a later prescription covers its medication decision.</p>
        <label>Prescription covering this visit<select value={prescriptionId} onChange={e => setPrescriptionId(e.target.value)} required>
          <option value="">Select a prescription</option>
          {evidence.map(p => <option key={p.prescription_id} value={p.prescription_id}>{p.rx_number || p.prescription_id} · {p.patient_name_snapshot} · {new Date(p.issued_at).toLocaleDateString('en-GB', { timeZone: 'Asia/Dubai' })}</option>)}
        </select></label>
        <ul>{evidence.filter(p => p.prescription_id === prescriptionId).flatMap(p => p.items_json || []).map((item, index) => <li key={index}>{item.name || item.product_id}</li>)}</ul>
      <details><summary>Add a clinical note (optional)</summary><label>Clinical note<textarea value={note} onChange={e => setNote(e.target.value)} maxLength={2000} rows={3} /></label></details>
      <p>Confirm only if this prescription covers the selected visit and no additional prescription is needed. This records your decision and clears this visit.</p>
      {error && <p role="alert">{error}</p>}
      <button className="clinical-primary-action" type="submit" disabled={busy || !prescriptionId}>{busy ? 'Saving…' : 'Confirm and clear this visit'}</button>
    </form>}
    {(purchase || intake) && <div className="inbox-review-decisions">
      {waitingForInfo && <p role="status">Waiting for an answer: {task.raw.requested_info}</p>}
      <label>{waitingForInfo ? 'Patient answer' : 'Review note or information requested'}
        <textarea value={note} onChange={e => setNote(e.target.value)} maxLength={2000} rows={3} disabled={busy || needsRefresh} />
      </label>
      {waitingForInfo ? <button type="button" disabled={busy || needsRefresh || !note.trim()} onClick={() => decide('answer_info')}>Record answer</button> : <>
        <button type="button" disabled={busy || needsRefresh || !note.trim()} onClick={() => decide('reject')}>Reject</button>
        <button type="button" disabled={busy || needsRefresh || !note.trim()} onClick={() => decide('request_more_info')}>Request Info</button>
        <button type="button" disabled={busy || needsRefresh || !note.trim()} onClick={() => decide('no_answer')}>No Answer</button>
      </>}
      <p>Request Info keeps the review open. No Answer creates an Ops callback. Rejection blocks dispensing.</p>
    </div>}
  </section>;
}
