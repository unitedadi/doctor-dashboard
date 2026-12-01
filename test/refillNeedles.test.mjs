import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import test from 'node:test';

test('refill cart and approval payload preserve the previous purchase needle choice', async t => {
  const cwd = fileURLToPath(new URL('../', import.meta.url));
  await mkdir(`${cwd}output`, { recursive: true });
  const harness = await mkdtemp(`${cwd}output/refill-needles-`);
  await writeFile(`${harness}/index.html`, `<!doctype html><title>Refill needle regression</title><div id="root"></div>
    <script type="module">
      import React from 'react';
      import { createRoot } from 'react-dom/client';
      import '/src/data.js';
      import '/src/components/shell.jsx';
      import '/src/components/clinicalUi.jsx';
      import '/src/components/prescribe.jsx';
      import '/src/styles/dashboard.css';
      const root = createRoot(document.getElementById('root'));
      window.mount = key => root.render(React.createElement(window.DD_PrescribeView, {
        key, initialRefillRequestId: 'synthetic-refill', initialPatientId: 'synthetic-patient',
        initialCustomerId: 'synthetic-customer', initialTrackKey: 'weight-loss'
      }));
    </script>`);
  const socket = createServer();
  await new Promise(resolve => socket.listen(0, '127.0.0.1', resolve));
  const port = socket.address().port;
  await new Promise(resolve => socket.close(resolve));
  const origin = `http://127.0.0.1:${port}`;
  const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', String(port), '--strictPort'], {
    cwd, env: { ...process.env, VITE_API_BASE: '/api', VITE_API_PROXY_TARGET: 'http://127.0.0.1:1' }, stdio: 'ignore'
  });
  let browser;
  try {
    for (let attempt = 0; attempt < 200; attempt++) {
      if (await fetch(origin).then(r => r.ok).catch(() => false)) break;
      await delay(25);
    }
    browser = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE } : { channel: 'chromium' });
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const medication = { product_id: 'synthetic-mounjaro', name: 'Mounjaro 5 mg', price_fils: 173400, active: true,
      attributes_json: { category: 'WEIGHT_LOSS' } };
    const needles = { product_id: 'product_76351c184fac', name: 'BD Micro Fine Needles (x4)', price_fils: 1000, active: true,
      attributes_json: { category: 'SUPPLY', product_type: 'NEEDLES' } };
    let purchase;
    let contextDelay = 0;
    const payloads = [];
    await page.route('**/*', async route => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.origin !== origin) return route.abort();
      if (!url.pathname.startsWith('/api/')) return route.continue();
      if (request.method() === 'POST' && url.pathname.endsWith('/synthetic-refill/prescriptions')) {
        payloads.push(request.postDataJSON());
        return route.fulfill({ status: 201, json: { checkout_url: 'https://example.test/rx', prescription_checkout: { prescription_id: 'synthetic-rx' } } });
      }
      if (request.method() !== 'GET') return route.abort();
      if (url.pathname.endsWith('/synthetic-refill')) {
        await delay(contextDelay);
        return route.fulfill({ json: { refill_request: {
          refill_request_id: 'synthetic-refill', patient_id: 'synthetic-patient', customer_id: 'synthetic-customer',
          medication_context: { previous_purchase: purchase, care_plans: [] }
        } } });
      }
      if (url.pathname.endsWith('/prescribable-patients')) return route.fulfill({ json: { patients: [{
        patient_id: 'synthetic-patient', customer_id: 'synthetic-customer', name: 'Synthetic Member',
        track_key: 'weight-loss', doctor_id: 'doctor_sami_dev', can_prescribe: true
      }] } });
      if (url.pathname.endsWith('/prescribable-products')) return route.fulfill({ json: { products: [medication] } });
      if (url.pathname.includes('/products/product_76351c184fac')) return route.fulfill({ json: { product: needles } });
      if (url.pathname.endsWith('/chart')) return route.fulfill({ json: { patient: { id: 'synthetic-patient', name: 'Synthetic Member' }, clinical: {} } });
      return route.fulfill({ json: {} });
    });
    await page.goto(`${origin}/${harness.slice(cwd.length)}/index.html`);
    await page.waitForFunction(() => typeof window.mount === 'function');
    for (const [name, items, expectedNeedles] of [
      ['last order without needles', [medication], false],
      ['last order with needles', [medication, needles], true],
      ['no prior order', null, true],
    ]) {
      await t.test(name, async () => {
        purchase = items ? { order_id: 'synthetic-order', items } : null;
        await page.evaluate(key => window.mount(key), name);
        await page.getByText('Patient check-in', { exact: true }).waitFor();
        const row = page.locator('.rx-product-row').filter({ hasText: 'Mounjaro 5 mg' });
        await row.getByRole('button', { name: 'Add', exact: true }).click();
        const cart = page.locator('.rx-cart-item');
        await cart.filter({ hasText: 'Mounjaro 5 mg' }).waitFor();
        assert.equal(await cart.filter({ hasText: needles.name }).count(), Number(expectedNeedles));
        // Removing and re-adding medication must preserve the inherited choice.
        await cart.filter({ hasText: 'Mounjaro 5 mg' }).locator('.x').click();
        await row.getByRole('button', { name: 'Add', exact: true }).click();
        await cart.filter({ hasText: 'Mounjaro 5 mg' }).waitFor();
        assert.equal(await cart.filter({ hasText: needles.name }).count(), Number(expectedNeedles));
        await page.screenshot({ path: `/tmp/refill-needles-${expectedNeedles ? 'with' : 'without'}.png`, fullPage: true });
        await page.getByRole('button', { name: 'Issue refill prescription', exact: true }).click();
        await page.getByText('Refill prescription issued', { exact: true }).first().waitFor();
        assert.deepEqual(payloads.at(-1).items.map(i => i.product_id), expectedNeedles ? [medication.product_id, needles.product_id] : [medication.product_id]);
      });
    }
    await t.test('waits for prior order context before allowing cart additions', async () => {
      purchase = { order_id: 'synthetic-order', items: [medication] };
      contextDelay = 1000;
      await page.evaluate(() => window.mount('delayed'));
      const add = page.locator('.rx-product-row').getByRole('button', { name: 'Add', exact: true });
      await add.click();
      assert.equal(await page.locator('.rx-cart-item').count(), 0);
      await page.getByText('Patient check-in', { exact: true }).waitFor();
      await add.click();
      await page.locator('.rx-cart-item').filter({ hasText: 'Mounjaro 5 mg' }).waitFor();
      assert.equal(await page.locator('.rx-cart-item').count(), 1);
    });
    assert.deepEqual(errors, []);
  } finally {
    await browser?.close();
    server.kill();
    await rm(harness, { recursive: true, force: true });
  }
});
