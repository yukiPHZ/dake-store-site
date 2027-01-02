import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { renderProductPageHtml } from "../functions/_lib/product-ssr.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const template = fs.readFileSync(path.join(ROOT, "public/product/index.html"), "utf8");
const productsData = JSON.parse(fs.readFileSync(path.join(ROOT, "public/assets/data/store_products.generated.json"), "utf8"));
const appsData = JSON.parse(fs.readFileSync(path.join(ROOT, "public/assets/data/apps.generated.json"), "utf8"));

test("all 50 public products render unique title, OGP, canonical, JSON-LD, and noscript summary", () => {
  assert.equal(productsData.items.length, 50);
  const titles = new Set();
  for (const item of productsData.items) {
    const html = renderProductPageHtml(template, item.id, productsData, appsData);
    const titleMatch = html.match(/<title>([^<]+)<\/title>/);
    assert.ok(titleMatch, `Missing title for ${item.id}`);
    assert.ok(titleMatch[1].includes(item.title), `Title missing product name for ${item.id}: ${titleMatch[1]}`);
    titles.add(titleMatch[1]);

    assert.match(html, /<meta name="description" content="[^"]+">/, item.id);
    assert.match(html, new RegExp(`<link rel="canonical" href="https://store\\.dakeapp\\.com/product/\\?id=${encodeURIComponent(item.id).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}">`), item.id);
    assert.match(html, /<meta property="og:title" content="[^"]+">/, item.id);
    assert.match(html, /<meta property="og:image" content="https?:\/\/[^"]+">/, item.id);
    assert.match(html, /<meta name="twitter:card" content="summary_large_image">/, item.id);
    assert.match(html, /<noscript>[\s\S]*税込価格/, item.id);

    const ldMatch = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
    assert.ok(ldMatch, `Missing JSON-LD for ${item.id}`);
    const ld = JSON.parse(ldMatch[1]);
    assert.equal(ld["@type"], "SoftwareApplication", item.id);
    assert.equal(ld.offers?.price, String(item.price), `Price mismatch in JSON-LD for ${item.id}`);
    assert.equal(ld.offers?.priceCurrency, "JPY", item.id);
    assert.equal(ld.creator?.["@id"], "https://yukihikokikuta.com/#person", item.id);
  }
  assert.equal(titles.size, 50, "Expected 50 unique SSR titles");
});

test("SHIMARISU_Pack and unknown/empty ids return safe noindex fallbacks", () => {
  const disc = renderProductPageHtml(template, "SHIMARISU_Pack", productsData, appsData);
  assert.match(disc, /販売終了/);
  assert.match(disc, /content="noindex,follow"/);
  assert.match(disc, /\/product\/\?id=SHIMARISU_v2/);

  for (const badId of ["", "nonexistent_product_xyz", "<script>alert(1)</script>"]) {
    const html = renderProductPageHtml(template, badId, productsData, appsData);
    assert.match(html, /content="noindex,follow"/);
    assert.doesNotMatch(html, /<script>alert\(1\)<\/script>/);
    assert.match(html, /<noscript>/);
  }
});
