export function mergePatientNotes(incoming = [], existing = []) {
  const notes = new Map();
  for (const note of [...incoming, ...existing]) if (note?.note_id && !notes.has(String(note.note_id))) notes.set(String(note.note_id), note);
  return [...notes.values()].sort((a,b) => Date.parse(b.created_at)-Date.parse(a.created_at) || String(a.note_id).localeCompare(String(b.note_id)));
}
export function noteSourceLabel(source) {
  return ({ CLINICAL_NOTE: 'Clinical note', RX_CONSULTATION: 'Rx consultation', QUICKWLP_CONSULTATION: 'Quick Consult', OPS_FOLLOW_UP: 'Ops follow-up' })[source] || 'Clinical note';
}
