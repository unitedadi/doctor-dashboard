import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { test } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";
import { fetchJson, setApiTokenProvider } from "../src/lib/authFetch.js";
import { bHealthUrl, fetchBHealth, failedBHealth, bHealthIssue, prescriptionItems } from "../src/lib/bHealthFormulary.js";

const workspace = { apiBase: "/api", doctorId: "doctor_A", trackKey: "peptides" };
const url = bHealthUrl(workspace);
const offer = { sku: "S1", product_id: "bh-S1", name: "Test pack", available: true, customer_unit_fils: 1900 };
const data = {
  version: "v1",
  programmes: [{ key: "PG1", title: "General", headings: [{ key: "H1", title: "Daily", type: "Routine",
    rows: [{ key: "N1", options: [{ product_key: "P1", role: "MAIN" }] }] }] }],
  products: [{ key: "P1", packs: [{ supplier_sku: "S1" }] }],
  offers: [offer],
};
const item = {
  product_id: "bh-S1", name: "Test pack", quantity: 1, price_fils: 1900,
  need_id: "N1", formulary_version: "v1", doctor_instructions: "",
};
const medicine = { product_id: "medicine", quantity: 1, doctor_instructions: "Example instruction" };

test("uses the ordinary workspace or QuickWLP doctor and consultation track, without patient identifiers", () => {
  assert.equal(url, "/api/doctor/b-health/formulary?doctor_id=doctor_A&track_key=peptides");
  const quickWlp = { doctorId: "doctor B", trackKey: "weight-loss" };
  assert.equal(bHealthUrl({ ...workspace, quickWlp }),
    "/api/doctor/b-health/formulary?doctor_id=doctor+B&track_key=weight-loss");
});

test("the authenticated reader handles a refusal and a successful retry on the same protected route", async t => {
  const replies = [new Response("Forbidden", { status: 403 }), Response.json(data)];
  setApiTokenProvider(async () => "synthetic");
  t.after(() => setApiTokenProvider(null));
  t.mock.method(globalThis, "fetch", async (path, init) => {
    assert.equal(path, url);
    assert.equal(init.headers.get("Authorization"), "Bearer synthetic");
    assert.equal(init.cache, "no-store");
    assert.equal(init.method || "GET", "GET");
    return replies.shift();
  });
  const denied = await fetchBHealth(fetchJson, url).catch(e => failedBHealth({ data }, e));
  assert.equal(denied.data, null);
  assert.match(denied.error, /workspace/);
  assert.ok(bHealthIssue([item], denied));
  const recovered = await fetchBHealth(fetchJson, url);
  assert.deepEqual(recovered.data, data);
  assert.equal(bHealthIssue([item], recovered), "");
  assert.deepEqual(replies, []);
});

test("expired sign-in clears private results and gives different guidance from a workspace refusal", () => {
  assert.equal(failedBHealth({ data }, { status: 401 }).data, null);
  assert.match(failedBHealth({ data }, { status: 401 }).error, /Sign in/);
  assert.match(failedBHealth({ data }, { status: 403 }).error, /cannot view/);
});

test("a transient error retains the catalogue for review and blocks only prescriptions containing B. Health", async () => {
  const existing = await fetchBHealth(async () => data, url);
  for (const err of [new TypeError("offline"), { status: 503 }]) {
    const failed = failedBHealth(existing, err);
    assert.equal(failed.data, data);
    assert.match(failed.error, err.status ? /server/ : /connection/);
    assert.ok(bHealthIssue([medicine, item], failed));
    assert.equal(bHealthIssue([medicine], failed), "");
  }
  assert.ok(bHealthIssue([item], {}));
  assert.equal(bHealthIssue([item], await fetchBHealth(async () => data, url)), "");
});

test("rejects a public catalogue, a malformed tree or an available pack with no price", async () => {
  for (const invalid of [{ offers: [offer] }, { ...data, programmes: [{}] },
    { ...data, offers: [{ ...offer, customer_unit_fils: null }] }]) {
    const failed = await fetchBHealth(async () => invalid, url).catch(e => failedBHealth(null, e));
    assert.equal(failed.data, null);
    assert.match(failed.error, /incomplete/);
  }
});

test("requires fresh selection after price, stock or clinical mapping changes", () => {
  for (const changed of [{ ...data, version: "v2" }, { ...data, offers: [] },
    { ...data, offers: [{ ...offer, available: false }] },
    { ...data, offers: [{ ...offer, customer_unit_fils: 2000 }] }]) {
    assert.ok(bHealthIssue([item], { data: changed }));
  }
  assert.ok(bHealthIssue([{ ...item, need_id: undefined }], { data }));
  assert.equal(bHealthIssue([item], { data }), "");
});

test("submission preserves doctor text and the chosen need but never sends a blank instruction", () => {
  for (const doctor_instructions of ["", "  ", null, undefined]) {
    assert.deepEqual(prescriptionItems([medicine, { ...item, doctor_instructions }]), [
      medicine, { product_id: "bh-S1", quantity: 1, need_id: "N1", formulary_version: "v1" },
    ]);
  }
});

async function loadPicker() {
  const moduleUrl = new URL("../src/components/BHealthPicker.jsx", import.meta.url);
  const source = await readFile(moduleUrl, "utf8");
  const compiled = ts.transpileModule(source, {
    fileName: "BHealthPicker.jsx",
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.React },
  });
  const exports = {};
  new Function("require", "exports", compiled.outputText)(createRequire(moduleUrl), exports);
  return exports.default;
}

test("the live picker shows retry, prevents stale adds and increases, then enables the recovered offer", async () => {
  const Picker = await loadPicker();
  const render = (state, cart = []) => renderToStaticMarkup(React.createElement(Picker, {
    ...state, query: "", cart, formatPrice: String,
  }));
  assert.match(render({}), /Checking B. Health stock/);
  const denied = render(failedBHealth({ data }, { status: 403 }));
  assert.match(denied, /cannot view.*Retry/);
  assert.doesNotMatch(denied, /Test pack/);
  const stale = failedBHealth({ data }, { status: 503 });
  assert.match(render(stale), /Test pack.*disabled=""[^>]*>Add/);
  assert.match(render(stale, [item]), /aria-label="Increase Test pack" disabled/);
  assert.doesNotMatch(render(stale, [item]), /aria-label="Decrease Test pack" disabled/);
  const restored = render(await fetchBHealth(async () => data, url));
  assert.match(restored, /Test pack.*>Add/);
  assert.doesNotMatch(restored, /Retry|disabled/);
});

test("picker pairs main and alternative photos with exact variants, preserving prices and stock controls", async () => {
  const Picker = await loadPicker();
  const packs = ["primePB", "primeberry"];
  const catalogue = {
    version: "v1",
    programmes: [{ key: "PG", title: "General", headings: [{ key: "H", title: "Protein", type: "Routine",
      rows: [{ key: "N", options: packs.map((key, rank) => ({ product_key: key, role: rank ? "ALTERNATIVE" : "MAIN", rank })) }] }] }],
    products: packs.map(key => ({ key, packs: [{ supplier_sku: key }] })),
    offers: packs.map((sku, i) => ({ ...offer, sku, product_id: "bh-" + sku, available: !!i, reason: i ? null : "OUT_OF_STOCK" })),
  };
  const html = renderToStaticMarkup(React.createElement(Picker, { data: catalogue, query: "", cart: [], formatPrice: String }));
  assert.match(html, /primePB\.png.*Main.*Out of stock.*disabled=""[^>]*>Add/);
  assert.match(html, /primeberry\.png.*Alternative.*1900.*>Add/);
  assert.equal((html.match(/referrerPolicy="no-referrer"/gi) || []).length, 2);
});
