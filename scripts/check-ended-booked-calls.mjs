import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { createServer } from 'node:net'
import { setTimeout as delay } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

// Ended QuickWLP bookings require an outcome, never an inferred attendance status.
// Real React UI, synthetic patients, mocked API requests only. Never calls the live API.
const cwd = fileURLToPath(new URL('../', import.meta.url))
const socket = createServer()
await new Promise(resolve => socket.listen(0, '127.0.0.1', resolve))
const port = socket.address().port
await new Promise(resolve => socket.close(resolve))
const origin = `http://127.0.0.1:${port}`
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', String(port), '--strictPort'], {
  cwd,
  env: { ...process.env, VITE_SKIP_CLERK: '1', VITE_LOCAL_PREVIEW_DATA: 'false', VITE_API_BASE: '/api', VITE_API_PROXY_TARGET: 'http://127.0.0.1:1' },
  stdio: ['ignore', 'pipe', 'pipe'],
})
let serverOutput = ''
server.stdout.on('data', chunk => { serverOutput += chunk })
server.stderr.on('data', chunk => { serverOutput += chunk })
let browser
async function until(check, label) {
  for (let attempt = 0; attempt < 200; attempt++) {
    if (await check()) return
    await delay(25)
  }
  throw new Error(`Timed out: ${label}`)
}
function appointment(id, name, time, date, doctorId, source) {
  return {
    id, source, patient_id: `patient_${id}`, quickwlp_lead_id: `lead_${id}`,
    time, date, duration_minutes: 15, service_name: 'Quick Consult', visit_type: 'phone',
    status: 'BOOKED', track_key: 'weight-loss', doctor_id: doctorId,
    scheduled_start_at: `${date}T${time}:00+04:00`, scheduled_end_at: `${date}T${time.slice(0, 3)}15:00+04:00`,
    patient: { id: `patient_${id}`, name, initials: name[0], phone: '+971500000000' },
  }
}
try {
  await until(() => fetch(origin).then(r => r.ok).catch(() => false), 'local test server')
  browser = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE}:{channel:'chromium'})
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } })
  const page = await context.newPage()
  const errors = []
  const writes = []
  page.on('pageerror', error => errors.push(error.message))
  await page.clock.install({ time: new Date('2026-12-02T11:29:59Z') })
  await page.clock.pauseAt(new Date('2026-12-02T11:30:00Z'))
  const fixtures = (date) => [
    appointment('ended', 'Ended Booking', '14:00', date, 'doctor_sami_dev', 'quickwlp'),
    { ...appointment('api', 'API Awaiting', '14:00', date, 'doctor_sami_dev', 'quickwlp'), status: 'awaiting_outcome' },
    appointment('future', 'Future Booking', '16:00', date, 'doctor_sami_dev', 'quickwlp'),
    { ...appointment('live', 'Live Booking', '15:00', date, 'doctor_sami_dev', 'quickwlp'), scheduled_end_at: `${date}T15:45:00+04:00` },
    ...['COMPLETED', 'CANCELLED', 'NO_SHOW'].map(status => ({
      ...appointment(status, `${status} Booking`, '14:00', date, 'doctor_sami_dev', 'quickwlp'), status,
    })),
  ]
  await context.route('**/*', async route => {
    const req = route.request()
    const url = new URL(req.url())
    if (url.origin !== origin) return route.abort()
    if (!url.pathname.startsWith('/api/')) return route.continue()
    if (req.method() !== 'GET') { writes.push(`${req.method()} ${url.pathname}`); return route.abort() }
    if (url.pathname.endsWith('/dashboard/appointments')) return route.fulfill({ json: { today: fixtures(url.searchParams.get('date')), week: [] } })
    return route.fulfill({ json: { patients: [], tasks: [], metrics: {} } })
  })
  await page.goto(`${origin}/?account_id=mp_sami`)
  await until(() => page.locator('.apt-card').count().then(n => n === 7), 'schedule loaded')
  assert.ok((await page.title()).length > 0, 'page identity')
  assert.equal(new URL(page.url()).origin, origin)
  assert.equal(await page.locator('vite-error-overlay').count(), 0)
  const filter = name => page.locator('.apt-status-filters').getByRole('button', { name: new RegExp(`^${name}`) })
  const names = () => page.locator('.apt-card .apt-name').allTextContents()
  assert.equal(await page.locator('.apt-card').filter({ hasText: 'Ended Booking' }).getByText('Awaiting outcome', { exact: true }).count(), 1)
  await filter('Awaiting outcome').click()
  assert.deepEqual((await names()).sort(), ['API Awaiting', 'Ended Booking'])
  await page.locator('.apt-card').filter({ hasText: 'Ended Booking' }).click()
  assert.equal(await page.getByRole('button', { name: 'Mark no-show', exact: true }).count(), 1, 'doctor can resolve unknown outcome')
  assert.equal(await page.getByRole('button', { name: 'Complete consultation', exact: true }).count(), 1)
  if (process.env.ENDED_CALL_SCREENSHOT) await page.screenshot({ path: process.env.ENDED_CALL_SCREENSHOT })
  await filter('Upcoming').click()
  assert.deepEqual((await names()).sort(), ['Future Booking', 'Live Booking'])
  await filter('Needs action').click()
  assert.deepEqual((await names()).sort(), ['API Awaiting', 'COMPLETED Booking', 'Ended Booking', 'Live Booking', 'NO_SHOW Booking'])
  await filter('Completed').click()
  assert.deepEqual(await names(), ['COMPLETED Booking'])
  await filter('No-show').click()
  assert.deepEqual(await names(), ['NO_SHOW Booking'])
  await filter('Upcoming').click()
  // No refetch or server status transition: the UI's clock crosses the exact end.
  await page.clock.runFor(15 * 60_000)
  assert.deepEqual(await names(), ['Future Booking'])
  await filter('Awaiting outcome').click()
  assert.deepEqual((await names()).sort(), ['API Awaiting', 'Ended Booking', 'Live Booking'])
  assert.deepEqual(errors, [], 'no React/runtime errors')
  assert.deepEqual(writes, [], 'no attendance updates, calls, messages or other writes')
  console.log('PASS: legacy BOOKED and API awaiting_outcome, filters/counts, terminal statuses, actions, exact end boundary, runtime health, zero writes')
  await context.close()
} finally {
  await browser?.close()
  server.kill()
}
