const PLACEHOLDER_NAMES = new Set([
  'member',
  'patient',
  'patient details pending',
  'unknown',
  'unknown patient',
  'quick consult member',
  'quick wlp customer',
  'name not recorded',
  'name needs verification',
]);

export function formatDobForInput(value) {
  const text = String(value || '').trim();
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (iso) return `${iso[3]}/${iso[2]}/${iso[1]}`;
  return text;
}

export function cleanInitialName(value) {
  const name = String(value || '').trim();
  if (!name || PLACEHOLDER_NAMES.has(name.toLowerCase())) return '';
  return name;
}

export function memberFieldsForSelection(member) {
  if (!member) return { name: '', dateOfBirth: '', gender: '' };
  return {
    name: cleanInitialName(member.name),
    dateOfBirth: formatDobForInput(member.date_of_birth),
    gender: ['male', 'female', 'other'].includes(String(member.gender || '').toLowerCase())
      ? String(member.gender).toLowerCase()
      : '',
  };
}

export function initialIntakeSelection(context, task) {
  const members = Array.isArray(context?.members) ? context.members : [];
  const lockedPatientId = context?.linked_patient_id || context?.required_patient_id || '';
  // A sole account member is not proof of the purchaser's identity. Require a bound link or an explicit choice.
  const selectedPatientId = lockedPatientId;
  const selectedMember = members.find((m) => m.patient_id === selectedPatientId) || null;
  if (selectedMember) {
    return {
      selectedPatientId,
      lockedToMember: Boolean(lockedPatientId),
      ...memberFieldsForSelection(selectedMember),
    };
  }
  return {
    selectedPatientId: '',
    lockedToMember: Boolean(lockedPatientId),
    name: '',
    dateOfBirth: '',
    gender: '',
    fallbackPayerName: cleanInitialName(context?.payer_name || task?.patientName),
  };
}

export function buildCompleteIntakePayload({
  doctorId,
  reviewVersion,
  selectedPatientId,
  selectedMember,
  name,
  dateOfBirth,
  gender,
  approve,
}) {
  const cleanName = String(name || '').trim();
  const cleanDob = String(dateOfBirth || '').trim();
  const cleanGender = String(gender || '').trim().toLowerCase();
  const patientId = String(selectedPatientId || '').trim();

  const memberIsComplete = Boolean(
    patientId
    && selectedMember
    && Array.isArray(selectedMember.missing_fields)
    && selectedMember.missing_fields.length === 0
  );
  const memberUnchanged = Boolean(
    memberIsComplete
    && cleanName === cleanInitialName(selectedMember.name)
    && cleanDob === formatDobForInput(selectedMember.date_of_birth)
    && cleanGender === String(selectedMember.gender || '').toLowerCase()
  );

  if (memberUnchanged) {
    return {
      ok: true,
      payload: {
        doctor_id: doctorId,
        version: reviewVersion,
        patient_id: patientId,
        approve: Boolean(approve),
      },
    };
  }

  if (!cleanName) {
    return { ok: false, error: 'Enter the patient full name before continuing.' };
  }
  if (!cleanDob) {
    return { ok: false, error: 'Enter the patient date of birth (DD/MM/YYYY) before continuing.' };
  }
  if (!['male', 'female', 'other'].includes(cleanGender)) {
    return { ok: false, error: 'Select the patient gender before continuing.' };
  }

  const payload = {
    doctor_id: doctorId,
    version: reviewVersion,
    name: cleanName,
    date_of_birth: cleanDob,
    gender: cleanGender,
    approve: Boolean(approve),
  };
  if (patientId) payload.patient_id = patientId;
  return { ok: true, payload };
}

export function formatPurchaseIntakeError(code) {
  const messages = {
    patient_details_required: 'Enter the patient full name, date of birth, and gender before continuing.',
    invalid_patient_details: 'Enter the patient’s real full name (not a placeholder or phone number).',
    invalid_patient_date_of_birth: 'Enter a valid adult date of birth (DD/MM/YYYY, age 18 or older).',
    patient_profile_incomplete: 'Patient details are still incomplete. Check name, date of birth, and gender.',
    purchase_review_changed: 'This order was updated elsewhere. Refresh the inbox before trying again.',
    purchase_intake_unavailable: 'Patient details were already submitted for this order. Refresh the inbox.',
    purchase_review_unavailable: 'This order is no longer available in your review queue. Refresh the inbox.',
    select_existing_member: 'Select the matching patient already on this account instead of creating a duplicate.',
    existing_member_details_required: 'A patient with this name already exists on this account with missing details. Select them from the list and complete their details.',
    rx_active_member_required: 'This account has an active Weight Loss subscription for a specific member. Select that member to continue.',
    order_already_has_prescription: 'This order already has a prescription. Refreshing the inbox.',
    member_booking_forbidden: 'This member is not active for booking on this account. Ask CX to review the account.',
    patient_not_found: 'The selected patient record could not be found. Refresh the inbox and try again.',
    validation_error: 'Check that name, date of birth (DD/MM/YYYY), and gender are filled in correctly.',
  };
  return messages[code] || code || 'Could not save patient details. Refresh the inbox and try again.';
}
