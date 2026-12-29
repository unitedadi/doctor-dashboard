import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from 'playwright';
const evidence = process.env.CALL_PROOF_DIR || '/workspace/scratch/call-proof/doctor';
mkdirSync(evidence, { recursive: true });
const port = 3014, origin = `http://127.0.0.1:${port}`;
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', String(port), '--strictPort'], {
  env: { ...process.env, VITE_SKIP_CLERK: '1', VITE_LOCAL_PREVIEW_DATA: 'false', VITE_API_BASE: '/api', VITE_API_PROXY_TARGET: 'http://127.0.0.1:1' }, stdio: 'ignore'
});
let browser;
const types = { unqualified: 'Unqualified', weight_loss_program: 'Weight Loss Program', follow_up: 'Follow-up', lab_result_consultation: 'Lab Result Consultation' };
const requests = [], writes = [];
try {
  for (let i = 0; i < 200; i++) { if (await fetch(origin).then(r => r.ok).catch(() => false)) break; await delay(50); }
  browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || '/usr/bin/chromium' });
  for (const [account, doctor] of [['mp_sami', 'doctor_sami_dev'], ['mp_marwa', 'doctor_marwa']]) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, recordVideo: { dir: evidence } });
    await context.route('**/*', async route => {
      const req = route.request(), url = new URL(req.url());
      if (url.origin !== origin) return route.abort();
      if (!url.pathname.startsWith('/api/')) return route.continue();
      if (req.method() !== 'GET') { writes.push(url.pathname); return route.abort(); }
      if (url.pathname.endsWith('/dashboard/appointments')) {
        requests.push(Object.fromEntries(url.searchParams));
        const date = url.searchParams.get('date');
        const today = date === '2026-12-30' ? [] : Object.entries(types).map(([type, label], i) => ({
          id: `synthetic-${i}`, source: 'rx', patient_id: `fixture-${i}`, doctor_id: doctor, doctor_name: 'Test Doctor',
          date, time: `${14 + i}:00`, scheduled_start_at: `${date}T${14 + i}:00:00+04:00`, duration_minutes: 15,
          status: 'upcoming', consultation_kind: 'INITIAL', call_type: type, call_type_label: label, track_key: 'weight-loss',
          patient: { id: `fixture-${i}`, name: `Synthetic Appointment ${i}`, initials: 'SA' }
        }));
        return route.fulfill({ json: { today, week: [] } });
      }
      return route.fulfill({ json: { patients: [], tasks: [], metrics: {} } });
    });
    const page = await context.newPage();
    await page.clock.install({ time: new Date('2026-12-29T06:00:00Z') });
    await page.goto(`${origin}/?account_id=${account}`);
    await page.locator('.apt-card').first().waitFor();
    assert.equal(await page.locator('.apt-card').count(), 4);
    await page.screenshot({ path: `${evidence}/${account}-all.png`, fullPage: true });
    for (const [type, label] of Object.entries(types)) {
      await page.getByLabel('Call type', { exact: true }).selectOption(type);
      await page.waitForFunction(() => document.querySelectorAll('.apt-card').length === 1);
      assert.match(await page.locator('.apt-card').innerText(), new RegExp(label));
      await page.getByLabel('Doctor', { exact: true }).selectOption(doctor);
      await page.screenshot({ path: `${evidence}/${account}-${type}.png`, fullPage: true });
    }
    await page.getByLabel('Call type', { exact: true }).selectOption('all');
    await page.getByLabel('Appointment date', { exact: true }).fill('2026-12-30');
    await page.waitForFunction(() => document.querySelectorAll('.apt-card').length === 0);
    await page.screenshot({ path: `${evidence}/${account}-empty-date.png`, fullPage: true });
    assert(requests.some(row => row.date === '2026-12-30' && row.doctor_id === doctor));
    await context.close();
  }
  assert.deepEqual(writes, []);
  writeFileSync(`${evidence}/result.json`, JSON.stringify({ passed: true, fixture: 'synthetic local API boundary', manualCount: 4, requests, writes }, null, 2));
  console.log('PASS: both doctor accounts, four call types, doctor/date filters, empty date; screenshots and video retained');
} finally { await browser?.close(); server.kill('SIGTERM'); }
