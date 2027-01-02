const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const {
  state,
  isPublicProduct,
  isPackProduct,
  purchaseAction,
  deliveryNotice,
  includedItemsSection,
  productCard,
  findProduct,
  findAppForProduct,
  detailAction,
  containingPacksSection,
  trustChecklistBox,
  shimarisuScreensSection,
  discontinuedDetailHtml,
} = require("../public/assets/js/store.js");
const generated = require("../public/assets/data/store_products.generated.json");
const appsGenerated = require("../public/assets/data/apps.generated.json");

const stripeReady = {
  id: "stripe-ready",
  type: "app",
  status: "available",
  payment_status: "stripe_ready",
  stripe_payment_link: "https://buy.stripe.com/fixture",
  title: "Stripe-ready product",
  description: "Ready to purchase.",
  price: 300,
};

const boothOnly = {
  ...stripeReady,
  id: "booth-only",
  payment_status: "booth_only",
  stripe_payment_link: null,
  booth_url: "https://example.booth.pm/items/1",
};

const preparing = {
  ...stripeReady,
  id: "preparing",
  payment_status: "preparing",
  stripe_payment_link: null,
};

const downloadOnly = {
  ...stripeReady,
  id: "download-only",
  payment_status: "free_download",
  stripe_payment_link: null,
  download_url: "https://github.com/example/release",
};

const missingLink = {
  ...stripeReady,
  id: "missing-link",
  stripe_payment_link: null,
};

assert.equal(isPublicProduct(stripeReady), true);
assert.equal(isPublicProduct(boothOnly), false);
assert.equal(isPublicProduct(preparing), false);
assert.equal(isPublicProduct(downloadOnly), false);
assert.equal(isPublicProduct(missingLink), false);

const publicGeneratedItems = generated.items.filter(isPublicProduct);
assert.equal(publicGeneratedItems.length, 50);
assert.ok(publicGeneratedItems.every((item) => item.status === "available"));
assert.ok(publicGeneratedItems.every((item) => item.payment_status === "stripe_ready"));
assert.ok(publicGeneratedItems.every((item) => Boolean(item.stripe_payment_link)));

state.products = [stripeReady, boothOnly, preparing, downloadOnly, missingLink].filter(isPublicProduct);
assert.equal(findProduct("stripe-ready"), stripeReady);
assert.equal(findProduct("booth-only"), null);
assert.equal(findProduct("preparing"), null);
assert.equal(findProduct("download-only"), null);
assert.equal(findProduct("missing-link"), null);

const action = purchaseAction({
  ...stripeReady,
  booth_url: "https://example.booth.pm/items/1",
  download_url: "https://github.com/example/release",
});
assert.match(action, />購入する<\/a>/);
assert.match(action, /href="https:\/\/buy\.stripe\.com\/fixture"/);
assert.doesNotMatch(action, /Stripeで購入|BOOTHで見る|取得する|example\.booth|github\.com/);
assert.equal(purchaseAction(boothOnly), "");

const card = productCard(stripeReady);
assert.doesNotMatch(card, /Stripe対応|payment-pill|BOOTHで見る|取得する/);

assert.equal(generated.items.length, 50);

const discontinuedIds = [
  "DAKE_Pack_Memo",
  "dake_mail_kikuta",
  "dake_booth_assist",
  "video_shorts_cut",
  "dake_pdf_merge_mini",
  "dake_image_receiver",
  "DAKE_App_Doko",
  "dake_launcher",
  "game_alien_road",
  "game_diver_catch",
  "SHIMARISU_Pack",
];
for (const discontinuedId of discontinuedIds) {
  assert.equal(
    generated.items.some((item) => item.id === discontinuedId),
    false,
    `Discontinued product should not be in catalog: ${discontinuedId}`,
  );
}

assert.ok(
  generated.skipped.some(
    (entry) => entry.source_original.includes("SHIMARISU/ORIGINAL.md") && entry.reason === "status=discontinued",
  ),
);

const discontinuedHtml = discontinuedDetailHtml("SHIMARISU_Pack");
assert.match(discontinuedHtml, /販売終了/);
assert.match(discontinuedHtml, /\/product\/\?id=SHIMARISU_v2/);
assert.doesNotMatch(discontinuedHtml, /buy\.stripe\.com|購入する/);

const shimarisuV2 = generated.items.find((item) => item.id === "SHIMARISU_v2");
assert.ok(shimarisuV2);
assert.equal(shimarisuV2.price, 7980);
assert.equal(shimarisuV2.version, "2.0.0");
assert.equal(shimarisuV2.status, "available");
assert.equal(shimarisuV2.payment_status, "stripe_ready");
assert.match(shimarisuV2.stripe_payment_link || "", /^https:\/\/buy\.stripe\.com\//);
assert.equal(isPackProduct(shimarisuV2), true);
assert.equal(isPublicProduct(shimarisuV2), true);
assert.match(deliveryNotice(shimarisuV2), /ShimarisuKun_Setup\.exe/);
assert.match(trustChecklistBox(shimarisuV2), /決済直後にインストーラー（\.exe）を即時ダウンロード/);
assert.match(includedItemsSection(shimarisuV2), /ShimarisuKun_Setup\.exe/);

const packMail = generated.items.find((item) => item.id === "DAKE_Pack_Mail");
assert.ok(packMail);
assert.equal(isPackProduct(packMail), true);
assert.equal(packMail.included_items.length, 3);
assert.match(includedItemsSection(packMail), /Dakeメールリスト/);
assert.match(includedItemsSection(packMail), /Dakeメール下書き/);

const pdfMerge = generated.items.find((item) => item.id === "dake_pdf_merge");
assert.ok(pdfMerge);
assert.match(pdfMerge.title, /応援購入版/);
assert.match(pdfMerge.description, /無料配布版と同一機能/);

const batchPdf = generated.items.find((item) => item.id === "DAKE_Image_BatchPDF");
assert.ok(batchPdf);
assert.equal(batchPdf.status, "available");

// Verify all 50 catalog products have non-empty tags for search/filtering.
for (const item of generated.items) {
  assert.ok(
    Array.isArray(item.tags) && item.tags.length > 0,
    `Product is missing tags: ${item.id}`,
  );
}

// Verify all selling type=app products resolve a Detail link via apps.generated.json.
state.apps = appsGenerated.apps;
const sellingAppItems = publicGeneratedItems.filter((item) => item.type === "app");
for (const item of sellingAppItems) {
  const matchedApp = findAppForProduct(item);
  assert.ok(matchedApp && matchedApp.detail_url, `Missing Detail link mapping in apps.generated.json for ${item.id}`);
  assert.match(matchedApp.detail_url, /^https:\/\/dakeapp\.com\/apps\/[^/]+\/$/, `Invalid detail_url for ${item.id}: ${matchedApp.detail_url}`);
  assert.match(detailAction(item), /href="https:\/\/dakeapp\.com\/apps\/[^/]+\/"/, `detailAction missing href for ${item.id}`);
  assert.match(detailAction(item), />詳しい使い方を見る<\/a>/, `detailAction should use Japanese label for ${item.id}`);
}
for (const criticalId of ["dake_mail_attachmentextract", "DAKE_Image_BatchPDF"]) {
  const item = generated.items.find((entry) => entry.id === criticalId);
  assert.ok(item, `Critical product missing: ${criticalId}`);
  const matchedApp = findAppForProduct(item);
  assert.ok(matchedApp && matchedApp.detail_url, `Critical product missing Detail link: ${criticalId}`);
}

// Verify SHIMARISU_v2 reverse links to LP/guide and upsell from standalone apps.
state.products = publicGeneratedItems;
const shimarisuAction = detailAction(shimarisuV2);
assert.match(shimarisuAction, /https:\/\/shimarisu\.dakeapp\.com\//);
assert.match(shimarisuAction, /https:\/\/shimarisu\.dakeapp\.com\/guide\//);
assert.equal(containingPacksSection(shimarisuV2), "");

const shimarisuScreensHtml = shimarisuScreensSection(shimarisuV2);
assert.match(shimarisuScreensHtml, /実画面プレビュー（v2\.0）/);
for (const fileName of ["ui-01-home.webp", "ui-02-docs.webp", "ui-03-calendar.webp", "ui-04-mail.webp"]) {
  const assetPath = path.join(__dirname, "..", "public", "assets", "images", "products", "SHIMARISU_v2", fileName);
  assert.equal(fs.existsSync(assetPath), true, `Missing SHIMARISU_v2 UI screenshot: ${fileName}`);
  assert.match(shimarisuScreensHtml, new RegExp(`/assets/images/products/SHIMARISU_v2/${fileName.replace(/\./g, "\\.")}`));
}
assert.equal(shimarisuScreensSection(packMail), "");

const mansionSchedule = generated.items.find((item) => item.id === "dake_mansion_schedule");
assert.ok(mansionSchedule);
assert.match(containingPacksSection(mansionSchedule), /\/product\/\?id=SHIMARISU_v2/);

console.log("store-policy=passed");
