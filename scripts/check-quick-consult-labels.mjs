import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { mkdir, writeFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

// Real dashboard, synthetic records, GET-only local mocks. No external traffic.
const cwd = fileURLToPath(new URL('../', import.meta.url));
const phase = process.env.DOCLABEL_PHASE || 'after';
const output = `${cwd}output/doclabel1225/${phase}`;
await mkdir(output, { recursive: true });
const socket = createServer();
await new Promise(resolve => socket.listen(0, '127.0.0.1', resolve));
const port = socket.address().port;
await new Promise(resolve => socket.close(resolve));
const origin = `http://127.0.0.1:${port}`;
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', String(port), '--strictPort'], {
  cwd, env: { ...process.env, VITE_SKIP_CLERK: '1', VITE_LOCAL_PREVIEW_DATA: 'false', VITE_API_BASE: '/api', VITE_API_PROXY_TARGET: 'http://127.0.0.1:1' },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let serverOutput = '';
server.stdout.on('data', chunk => { serverOutput += chunk; });
server.stderr.on('data', chunk => { serverOutput += chunk; });
const checks = [];
async function check(name, run) {
  try { await run(); checks.push({ name, result: 'PASS' }); }
  catch (error) { checks.push({ name, result: 'FAIL', error: error.message }); }
}
const note = 'Synthetic support question: Please explain these lab results.\nSecond line from the support team.';
const longNote = `Synthetic long support note\n${'LongUnbrokenSyntheticText'.repeat(150)}\nLast line.`;
const htmlNote = '<script>window.noteExecuted = true</script>\n<img src=x onerror="window.noteExecuted=true"> & <b>literal question</b>';
const fixtures = [
  ['lab-free', 'Lab Free Synthetic', 'lab', 'QUICK_LAB', 'Laboratory consultation', 'Quick Consult · Lab results', note],
  ['lab-paid', 'Lab Paid Synthetic', 'lab', 'QUICK_LAB', 'Laboratory consultation', 'Quick Consult · Lab results', 'Synthetic paid lab question'],
  ['wlp-first', 'Weight First Synthetic', 'weight-loss', 'INITIAL', 'Quick WLP consultation', 'Quick Consult · Weight Loss', ''],
  ['wlp-followup', 'Weight Followup Synthetic', 'weight-loss', 'FOLLOW_UP', 'Quick WLP follow-up consultation', 'Quick Consult · Weight Loss', null],
  ['peptides', 'Peptide Synthetic', 'peptides', 'QUICK_PEPTIDES', 'Quick WLP consultation', 'Quick Consult · Peptides', null],
  ['unknown', 'Unknown Synthetic', 'future-track', 'FUTURE', 'Other consultation', 'Quick Consult', null],
  ['legacy-first', 'Legacy First Synthetic', undefined, 'QUICK_WLP', 'Quick WLP consultation', 'Quick Consult · Weight Loss', null],
  ['legacy-followup', 'Legacy Followup Synthetic', undefined, 'QUICK_WLP', 'Quick WLP follow-up consultation', 'Quick Consult · Weight Loss', null],
  ['missing', 'Missing Track Synthetic', undefined, undefined, 'Other consultation', 'Quick Consult', null],
  ['long', 'Long Note Synthetic', 'lab', 'QUICK_LAB', 'Laboratory consultation', 'Quick Consult · Lab results', longNote],
  ['html', 'HTML Note Synthetic', 'lab', 'QUICK_LAB', 'Laboratory consultation', 'Quick Consult · Lab results', htmlNote],
  ['blank', 'Blank Note Synthetic', 'weight-loss', 'INITIAL', 'Quick WLP consultation', 'Quick Consult · Weight Loss', ' \n\t '],
  ['denied', 'Denied Note Synthetic', 'lab', 'QUICK_LAB', 'Laboratory consultation', 'Quick Consult · Lab results', null],
];
const appointment = (f, date) => ({
  id: f[0], source: 'quickwlp', patient_id: `lead_${f[0]}`, quickwlp_lead_id: `lead_${f[0]}`, doctor_id: 'doctor_sami_dev',
  time: '16:00', date, duration_minutes: 15, service_name: f[4], visit_type: 'phone', status: 'BOOKED',
  track_key: f[2], consultation_kind: f[3], scheduled_start_at: `${date}T16:00:00+04:00`, scheduled_end_at: `${date}T16:15:00+04:00`,
  patient: { id: `lead_${f[0]}`, name: f[1], initials: 'SY', phone: '+971500000000' },
});
let browser;
try {
  for (let n = 0; n < 200; n++) {
    if (await fetch(origin).then(r => r.ok).catch(() => false)) break;
    if (n === 199) throw new Error(`Local Vite did not start: ${serverOutput}`);
    await delay(50);
  }
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium', args: ['--no-sandbox'] });
  for (const [device, width, height] of [['desktop', 1440, 1000], ['phone', 390, 844]]) {
    const context = await browser.newContext({ viewport: { width, height }, serviceWorkers: 'block' });
    const page = await context.newPage();
    page.setDefaultTimeout(2500);
    const errors = [], writes = [], external = [], consoleNotes = [], detailReads = [];
    let holdDetail = null;
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if ([note, longNote, htmlNote].some(text => m.text().includes(text))) consoleNotes.push(m.text()); });
    await page.clock.install({ time: new Date('2026-12-25T09:00:00Z') });
    await page.clock.pauseAt(new Date('2026-12-25T10:00:00Z'));
    await context.route('**/*', async route => {
      const req = route.request(), url = new URL(req.url());
      if (url.origin !== origin) { external.push(url.origin); return route.abort(); }
      if (!url.pathname.startsWith('/api/')) return route.continue();
      if (req.method() !== 'GET') { writes.push(req.method()); return route.abort(); }
      if (url.pathname.endsWith('/dashboard/appointments')) return route.fulfill({ json: { today: fixtures.map(f => appointment(f, url.searchParams.get('date'))), week: [] } });
      const f = fixtures.find(f => url.pathname === `/api/doctor/appointments/${f[0]}`);
      if (f) {
        detailReads.push(f[0]);
        if (f[0] === 'denied') return route.fulfill({ status: 403, json: { error: 'doctor_mismatch' } });
        if (holdDetail && f[0] === 'lab-paid') await holdDetail;
        return route.fulfill({ json: { ...appointment(f, '2026-12-25'), booking_notes: f[6] } }).catch(() => {});
      }
      return route.fulfill({ json: { patients: [], tasks: [], metrics: {} } });
    });
    await page.goto(`${origin}/?account_id=mp_sami`);
    await page.locator('.apt-card').first().waitFor({ timeout: 15000 }).catch(async error => { await page.screenshot({ path: `${output}/${device}-load-error.png` }); throw new Error(`${error.message}; runtime: ${errors.join('; ')}`); });
    const select = async id => {
      await page.locator('.apt-card').filter({ hasText: fixtures.find(f => f[0] === id)[1] }).click();
      await page.locator('.workbench-name').filter({ hasText: fixtures.find(f => f[0] === id)[1] }).waitFor();
      // Allow the selected-detail GET to finish, without advancing the app clock.
      await delay(100);
    };
    await check(`${device}: list labels and no note in list`, async () => {
      for (const f of fixtures) {
        const row = page.locator('.apt-card').filter({ hasText: f[1] });
        const contextText = await row.locator('.apt-meta').innerText();
        assert.equal(contextText, `${f[4]} · ${f[5]}`, f[0]);
      }
      assert.equal((await page.locator('.apt-main').innerText()).includes(note), false);
    });
    await page.locator('.apt-card').first().scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${output}/${device}-list.png`, fullPage: device === 'desktop' });
    for (const f of fixtures.slice(0, 9)) await check(`${device}: detail label ${f[0]}`, async () => {
      await select(f[0]);
      const text = await page.locator('.workbench-head').innerText();
      assert.ok(text.includes(f[5]), f[0]);
      if (f[0] === 'unknown' || f[0] === 'missing') assert.equal(text.includes('Weight Loss'), false);
    });
    await select('lab-free');
    await check(`${device}: note present, line breaks, detail GET only`, async () => {
      await page.getByText('Note from the support team', { exact: true }).waitFor({ timeout: 1500 });
      assert.equal(await page.locator('.workbench-booking-note').textContent(), note);
      assert.equal(await page.locator('.workbench-booking-note').evaluate(el => getComputedStyle(el).whiteSpace), 'pre-wrap');
      assert.ok(detailReads.includes('lab-free'));
      assert.equal((await page.locator('.apt-main').innerText()).includes(note), false);
      assert.equal((await page.title()).includes(note), false);
      assert.equal(page.url().includes('Synthetic support'), false);
    });
    await page.locator('.workbench-head').scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${output}/${device}-detail.png`, fullPage: device === 'desktop' });
    for (const id of ['wlp-first', 'wlp-followup', 'blank']) await check(`${device}: empty/null/blank note ${id}`, async () => {
      await select(id);
      assert.equal(await page.getByText('Note from the support team', { exact: true }).count(), 0);
      assert.equal(await page.locator('.workbench-booking-note').count(), 0);
    });
    await check(`${device}: long note readable and untruncated`, async () => {
      await select('long');
      const el = page.locator('.workbench-booking-note');
      assert.equal(await el.textContent({ timeout: 1500 }), longNote);
      assert.ok(await el.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
    });
    await check(`${device}: HTML stays literal and inert`, async () => {
      await select('html');
      const el = page.locator('.workbench-booking-note');
      assert.equal(await el.textContent({ timeout: 1500 }), htmlNote);
      assert.equal(await el.locator('script,img,b').count(), 0);
      assert.equal(await page.evaluate(() => window.noteExecuted), undefined);
    });
    await check(`${device}: selection race cannot leak previous note`, async () => {
      let release;
      holdDetail = new Promise(resolve => { release = resolve; });
      await select('lab-paid');
      await select('wlp-first');
      release(); holdDetail = null;
      await delay(100);
      assert.equal(await page.locator('.workbench-booking-note').count(), 0);
    });
    await check(`${device}: denied note keeps appointment visible without cached note`, async () => {
      await select('denied');
      assert.equal(await page.locator('.workbench-name').innerText(), 'Denied Note Synthetic');
      assert.equal(await page.locator('.workbench-booking-note').count(), 0);
    });
    await check(`${device}: filters/counts and existing actions`, async () => {
      const upcoming = page.locator('.apt-status-filters').getByRole('button', { name: /^Upcoming/ });
      assert.ok((await upcoming.innerText()).includes(String(fixtures.length)));
      await upcoming.click();
      assert.equal(await page.locator('.apt-card').count(), fixtures.length);
      await select('wlp-followup');
      assert.equal(await page.getByRole('button', { name: 'Cancel', exact: true }).count(), 1);
      assert.equal(await page.getByTitle('Show patient phone number', { exact: true }).count(), 1);
    });
    await check(`${device}: no runtime errors, note logs, writes or external API requests`, async () => {
      assert.deepEqual(errors, []); assert.deepEqual(consoleNotes, []); assert.deepEqual(writes, []); assert.ok(external.every(origin => origin === 'https://fonts.googleapis.com'), 'only the existing font request may be blocked; no external API');
    });
    await context.close();
  }
  await writeFile(`${output}/results.json`, JSON.stringify(checks, null, 2));
  for (const c of checks) console.log(`${c.result}: ${c.name}${c.error ? `: ${c.error}` : ''}`);
  if (checks.some(c => c.result === 'FAIL')) process.exitCode = 1;
} finally { await browser?.close(); server.kill(); }
