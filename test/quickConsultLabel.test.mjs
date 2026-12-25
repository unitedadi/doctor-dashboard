import assert from 'node:assert/strict';
import test from 'node:test';
import { quickConsultTrackLabel } from '../src/lib/quickConsultLabel.js';

for (const [name, track, kind, service, expected] of [
  ['free lab review', 'lab', 'QUICK_LAB', 'Laboratory consultation', 'Lab results'],
  ['paid lab consult', 'lab', 'QUICK_LAB', 'Laboratory consultation', 'Lab results'],
  ['weight loss first', 'weight-loss', 'INITIAL', 'Quick WLP consultation', 'Weight Loss'],
  ['weight loss follow-up', 'weight-loss', 'FOLLOW_UP', 'Quick WLP follow-up consultation', 'Weight Loss'],
  ['peptides', 'peptides', 'QUICK_PEPTIDES', 'Quick WLP consultation', 'Peptides'],
  ['unknown explicit track overrides legacy service', 'future-track', 'QUICK_WLP', 'Quick WLP consultation', ''],
  ['missing track and kind', undefined, undefined, 'Other consultation', ''],
  ['legacy first explicit kind', undefined, 'QUICK_WLP', undefined, 'Weight Loss'],
  ['generic service does not identify a track', undefined, 'INITIAL', 'Quick WLP consultation', ''],
  ['legacy follow-up explicit kind', null, 'QUICK_WLP', 'Quick WLP follow-up consultation', 'Weight Loss'],
  ['follow-up alone is not a track', undefined, 'FOLLOW_UP', undefined, ''],
  ['lab kind without track', null, 'QUICK_LAB', undefined, 'Lab results'],
  ['peptide kind without track', undefined, 'QUICK_PEPTIDES', undefined, 'Peptides'],
]) test(name, () => assert.equal(quickConsultTrackLabel(track, kind, service), expected));

test('prototype names are unknown tracks', () => {
  for (const track of ['constructor', 'toString', '__proto__']) assert.equal(quickConsultTrackLabel(track), '');
});

test('Quick Consult request display is neutral without changing prescribing track defaults', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../src/components/quickwlp.jsx', import.meta.url), 'utf8');
  const helpers = source.slice(source.indexOf('function titleCase'), source.indexOf('function MedicationLabel'));
  const mapper = source.slice(source.indexOf('function mapQuickWlpPrescription'), source.indexOf('function QuickWlpPrescriptionHistory'));
  const map = new Function('quickConsultTrackLabel', `${helpers}\n${mapper}\nreturn mapQuickWlpRequest;`)(quickConsultTrackLabel);
  for (const [track, label] of [['lab', 'Lab results'], ['weight-loss', 'Weight Loss'], ['peptides', 'Peptides'], ['future-track', ''], [undefined, '']]) {
    const request = map({ lead_id: 'synthetic', track_key: track });
    assert.equal(request.trackLabel, label);
    assert.equal(request.trackKey, track || 'weight-loss', 'existing prescribing contract is unchanged');
  }
});
