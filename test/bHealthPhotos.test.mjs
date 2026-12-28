import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { test } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { BHealthPhoto } from "../src/components/BHealthPhoto.js";
import skus from "../src/lib/bHealthPhotos.json" with { type: "json" };

test("the photo manifest contains unique, exact, same-origin PNGs", async () => {
  const folder = new URL("../public/assets/product/b-health/", import.meta.url);
  const files = (await readdir(folder)).filter(name => name.endsWith(".png"));
  assert.deepEqual(files.sort(), skus.map(sku => sku + ".png").sort());
  for (const sku of skus) {
    assert.match(sku, /^[a-zA-Z0-9-]+$/);
    const png = await readFile(new URL(sku + ".png", folder));
    assert.equal(png.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
    const html = renderToStaticMarkup(React.createElement(BHealthPhoto, { item: { productId: "bh-" + sku } }));
    assert.ok(html.includes('src="/assets/product/b-health/' + sku + '.png"'));
    assert.match(html, /loading="lazy"/);
    assert.match(html, /width="56" height="56"/);
  }
});

test("unrecognised products never guess by name, read remote image fields or build a URL", () => {
  for (const product_id of [undefined, null, "", "bh-../primePB", "primePB", "bh-PRIMEPB", "unknown"]) {
    const item = { product_id, name: "Prime Protein Beef Isolate", sku: "primePB", image: "https://invalid.example/pack.png" };
    assert.equal(renderToStaticMarkup(React.createElement(BHealthPhoto, { item })), "");
  }
});
