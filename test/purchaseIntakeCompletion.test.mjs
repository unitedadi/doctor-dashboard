import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCompleteIntakePayload,
  cleanInitialName,
  formatDobForInput,
  formatPurchaseIntakeError,
  initialIntakeSelection,
} from '../src/lib/purchaseIntakeCompletion.js';

test('formats ISO dates as DD/MM/YYYY for doctor entry while preserving DD/MM/YYYY', () => {
  assert.equal(formatDobForInput('1990-06-15'), '15/06/1990');
  assert.equal(formatDobForInput('15/06/1990'), '15/06/1990');
  assert.equal(formatDobForInput(null), '');
});

test('never pre-populates placeholder names into the intake form', () => {
  assert.equal(cleanInitialName('Patient details pending'), '');
  assert.equal(cleanInitialName('Unknown patient'), '');
  assert.equal(cleanInitialName('Nadia Al Mansoori'), 'Nadia Al Mansoori');
});

test('initialIntakeSelection locks and pre-fills when linked_patient_id or required_patient_id is present', () => {
  const locked = initialIntakeSelection({
    linked_patient_id: 'pat_1',
    required_patient_id: null,
    members: [
      { patient_id: 'pat_1', name: 'Felix Example', date_of_birth: '1985-03-20', gender: 'male', missing_fields: [] },
    ],
  }, {});
  assert.deepEqual(locked, {
    selectedPatientId: 'pat_1',
    lockedToMember: true,
    name: 'Felix Example',
    dateOfBirth: '20/03/1985',
    gender: 'male',
  });

  const blank = initialIntakeSelection({ linked_patient_id: null, required_patient_id: null, members: [] }, { patientName: 'Patient details pending' });
  assert.equal(blank.selectedPatientId, '');
  assert.equal(blank.lockedToMember, false);
  assert.equal(blank.name, '');
});

test('buildCompleteIntakePayload builds new-patient payload with approve flag and rejects missing fields', () => {
  assert.equal(
    buildCompleteIntakePayload({
      doctorId: 'doctor_sami_dev',
      reviewVersion: 1,
      selectedPatientId: '',
      selectedMember: null,
      name: '',
      dateOfBirth: '15/06/1990',
      gender: 'female',
      approve: true,
    }).ok,
    false
  );

  const built = buildCompleteIntakePayload({
    doctorId: 'doctor_sami_dev',
    reviewVersion: 2,
    selectedPatientId: '',
    selectedMember: null,
    name: '  Nadia Al Mansoori ',
    dateOfBirth: '15/06/1990',
    gender: 'female',
    approve: true,
  });
  assert.deepEqual(built, {
    ok: true,
    payload: {
      doctor_id: 'doctor_sami_dev',
      version: 2,
      name: 'Nadia Al Mansoori',
      date_of_birth: '15/06/1990',
      gender: 'female',
      approve: true,
    },
  });
});

test('buildCompleteIntakePayload sends patient_id only when selecting an unchanged complete member', () => {
  const member = {
    patient_id: 'pat_complete',
    name: 'Omar Complete',
    date_of_birth: '1982-11-04',
    gender: 'male',
    missing_fields: [],
  };
  const unchanged = buildCompleteIntakePayload({
    doctorId: 'doctor_sami_dev',
    reviewVersion: 1,
    selectedPatientId: 'pat_complete',
    selectedMember: member,
    name: 'Omar Complete',
    dateOfBirth: '04/11/1982',
    gender: 'male',
    approve: true,
  });
  assert.deepEqual(unchanged, {
    ok: true,
    payload: {
      doctor_id: 'doctor_sami_dev',
      version: 1,
      patient_id: 'pat_complete',
      approve: true,
    },
  });

  const updated = buildCompleteIntakePayload({
    doctorId: 'doctor_sami_dev',
    reviewVersion: 1,
    selectedPatientId: 'pat_incomplete',
    selectedMember: { patient_id: 'pat_incomplete', name: 'Felix', date_of_birth: null, gender: null, missing_fields: ['date_of_birth', 'gender'] },
    name: 'Felix Example',
    dateOfBirth: '20/03/1985',
    gender: 'male',
    approve: false,
  });
  assert.deepEqual(updated, {
    ok: true,
    payload: {
      doctor_id: 'doctor_sami_dev',
      version: 1,
      patient_id: 'pat_incomplete',
      name: 'Felix Example',
      date_of_birth: '20/03/1985',
      gender: 'male',
      approve: false,
    },
  });
});

test('formatPurchaseIntakeError returns actionable messages for backend errors', () => {
  assert.match(formatPurchaseIntakeError('invalid_patient_date_of_birth'), /18/);
  assert.match(formatPurchaseIntakeError('rx_active_member_required'), /subscription/i);
  assert.match(formatPurchaseIntakeError('purchase_review_changed'), /Refresh/i);
});

test('never automatically chooses an unbound patient merely because the account has one file',()=>{const selection=initialIntakeSelection({members:[{patient_id:'only-file',name:'Different Person',date_of_birth:'1990-01-01',gender:'female'}]},{});assert.equal(selection.selectedPatientId,'');assert.equal(selection.lockedToMember,false);});
