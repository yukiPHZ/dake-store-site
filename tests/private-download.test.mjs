import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import {
  DESKTOP_DELIVERIES,
  handleDownload,
  handleDownloadStatus,
} from "../functions/_lib/private-download.mjs";

const SESSION_ID = "cs_live_fixture";
const PAYMENT_LINK_ID = "plink_fixture";
const EXPECTED_KEY = "desktop/DAKE_Mail_Draft/current.zip";

const session = (overrides = {}) => ({
  id: SESSION_ID,
  livemode: true,
  payment_status: "paid",
  payment_link: PAYMENT_LINK_ID,
  metadata: { dake_item_id: "DAKE_Mail_Draft" },
  ...overrides,
});

const paymentLink = (overrides = {}) => ({
  id: PAYMENT_LINK_ID,
  livemode: true,
  metadata: {
    dake_item_id: "DAKE_Mail_Draft",
    purchase_delivery_method: "stripe_session_private_r2",
  },
  ...overrides,
});

const stripeFetch = ({ sessionValue = session(), paymentLinkValue = paymentLink() } = {}) => {
  const calls = [];
  const fetch = async (url, options) => {
    calls.push({ url, options });
    if (url.includes("/checkout/sessions/")) {
      if (sessionValue === null) return Response.json({}, { status: 404 });
      return Response.json(sessionValue);
    }
    if (url.includes("/payment_links/")) {
      if (paymentLinkValue === null) return Response.json({}, { status: 404 });
      return Response.json(paymentLinkValue);
    }
    return Response.json({}, { status: 404 });
  };
  return { fetch, calls };
};

const environment = ({ hasObject = true } = {}) => {
  const calls = [];
  const bucket = {
    async head(key) {
      calls.push(["head", key]);
      return hasObject ? { key } : null;
    },
    async get(key) {
      calls.push(["get", key]);
      return hasObject ? { body: new TextEncoder().encode("mock zip") } : null;
    },
  };
  return {
    env: {
      STRIPE_SECRET_KEY: "sk_live_fixture",
      DAKE_DESKTOP_RELEASES: bucket,
    },
    calls,
  };
};

const request = (query = `session_id=${SESSION_ID}`) =>
  new Request(`https://store.dakeapp.com/api/download?${query}`);

test("paid live Desktop purchase returns the fixed private R2 object", async () => {
  const stripe = stripeFetch();
  const r2 = environment();
  const response = await handleDownload(request(), r2.env, stripe.fetch);

  assert.equal(response.status, 200);
  assert.equal(await response.text(), "mock zip");
  assert.equal(response.headers.get("Content-Type"), "application/zip");
  assert.match(response.headers.get("Content-Disposition"), /DAKE_Mail_Draft\.zip/);
  assert.deepEqual(r2.calls, [["get", EXPECTED_KEY]]);
  assert.equal(stripe.calls.length, 2);
  assert.ok(stripe.calls.every((call) => call.options.method === "GET"));
});

test("status verifies the purchase and R2 object without returning the ZIP", async () => {
  const stripe = stripeFetch();
  const r2 = environment();
  const response = await handleDownloadStatus(request(), r2.env, stripe.fetch);

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    itemId: "DAKE_Mail_Draft",
    title: "Dakeメール下書き",
    fileName: "DAKE_Mail_Draft.zip",
    deliveryKind: "zip",
  });
  assert.deepEqual(r2.calls, [["head", EXPECTED_KEY]]);
});

test("unpaid purchase is rejected", async () => {
  const stripe = stripeFetch({ sessionValue: session({ payment_status: "unpaid" }) });
  const r2 = environment();
  const response = await handleDownload(request(), r2.env, stripe.fetch);
  assert.equal(response.status, 403);
  assert.deepEqual(r2.calls, []);
});

test("test mode purchase is rejected", async () => {
  const stripe = stripeFetch({ sessionValue: session({ livemode: false }) });
  const r2 = environment();
  const response = await handleDownload(request("session_id=cs_test_fixture"), r2.env, stripe.fetch);
  assert.equal(response.status, 403);
  assert.deepEqual(r2.calls, []);
});

test("missing Session is rejected", async () => {
  const stripe = stripeFetch({ sessionValue: null });
  const r2 = environment();
  const response = await handleDownload(request(), r2.env, stripe.fetch);
  assert.equal(response.status, 404);
  assert.deepEqual(r2.calls, []);
});

test("missing DAKE metadata is rejected", async () => {
  const stripe = stripeFetch({ paymentLinkValue: paymentLink({ metadata: {} }) });
  const r2 = environment();
  const response = await handleDownload(request(), r2.env, stripe.fetch);
  assert.equal(response.status, 403);
  assert.deepEqual(r2.calls, []);
});

test("unknown, discontinued, and manual-delivery items are rejected", async () => {
  for (const [itemId, deliveryMethod] of [
    ["unknown_product", "stripe_session_private_r2"],
    ["DAKE_Pack_Memo", "stripe_session_private_r2"],
    ["dake_mail_kikuta", "stripe_session_private_r2"],
    ["dake_pdf_merge_mini", "stripe_session_private_r2"],
    ["DAKE_Pack_Mail", "manual_email_private_download"],
  ]) {
    const stripe = stripeFetch({
      sessionValue: session({ metadata: { dake_item_id: itemId } }),
      paymentLinkValue: paymentLink({
        metadata: {
          dake_item_id: itemId,
          purchase_delivery_method: deliveryMethod,
        },
      }),
    });
    const r2 = environment();
    const response = await handleDownload(request(), r2.env, stripe.fetch);
    assert.equal(response.status, 403);
    assert.deepEqual(r2.calls, []);
  }
});

test("all 50 catalog products, archived SHIMARISU_Pack, and dake_notion_card_9800 (52 entries total) are allowlisted for private R2 delivery", async () => {
  const catalog = JSON.parse(
    await readFile(new URL("../public/assets/data/store_products.generated.json", import.meta.url), "utf8"),
  );
  assert.equal(Object.keys(DESKTOP_DELIVERIES).length, 52);
  assert.equal(catalog.items.length, 50);
  assert.ok(DESKTOP_DELIVERIES.SHIMARISU_Pack);
  assert.equal(DESKTOP_DELIVERIES.dake_notion_card_9800.objectKey, "notion/dake_notion_card_9800/current.zip");
  assert.equal(DESKTOP_DELIVERIES.dake_notion_card_9800.deliveryKind, "notion_template_zip");
  for (const item of catalog.items) {
    const entry = DESKTOP_DELIVERIES[item.id];
    assert.ok(entry, `Missing DESKTOP_DELIVERIES entry for ${item.id}`);
    if (item.id === "SHIMARISU_v2") {
      assert.equal(entry.objectKey, "desktop/SHIMARISU_v2/ShimarisuKun_Setup.exe");
      assert.equal(entry.fileName, "ShimarisuKun_Setup.exe");
      assert.equal(entry.contentType, "application/vnd.microsoft.portable-executable");
      assert.equal(entry.deliveryKind, "installer_exe");
    } else {
      assert.equal(entry.objectKey, `desktop/${item.id}/current.zip`);
      assert.equal(entry.fileName, `${item.id}.zip`);
    }
  }

  for (const itemId of ["dake_mail_attachmentextract", "DAKE_Pack_Document", "DAKE_Pack_Mail", "SHIMARISU_Pack", "dake_pdf_merge", "dake_folder_overviewrename", "dake_pdf_insert"]) {
    const stripe = stripeFetch({
      sessionValue: session({ metadata: { dake_item_id: itemId } }),
      paymentLinkValue: paymentLink({
        metadata: {
          dake_item_id: itemId,
          purchase_delivery_method: "stripe_session_private_r2",
        },
      }),
    });
    const r2 = environment();
    const response = await handleDownload(request(), r2.env, stripe.fetch);
    assert.equal(response.status, 200);
    assert.deepEqual(r2.calls, [["get", `desktop/${itemId}/current.zip`]]);
  }
});

test("SHIMARISU_v2 delivers the Windows installer .exe with portable-executable Content-Type and installer_exe status", async () => {
  const stripe = stripeFetch({
    sessionValue: session({ metadata: { dake_item_id: "SHIMARISU_v2" } }),
    paymentLinkValue: paymentLink({
      metadata: {
        dake_item_id: "SHIMARISU_v2",
        purchase_delivery_method: "stripe_session_private_r2",
      },
    }),
  });

  const statusR2 = environment();
  const statusResponse = await handleDownloadStatus(request(), statusR2.env, stripe.fetch);
  assert.equal(statusResponse.status, 200);
  assert.deepEqual(await statusResponse.json(), {
    itemId: "SHIMARISU_v2",
    title: "しまりすくん v2.0",
    fileName: "ShimarisuKun_Setup.exe",
    deliveryKind: "installer_exe",
  });
  assert.deepEqual(statusR2.calls, [["head", "desktop/SHIMARISU_v2/ShimarisuKun_Setup.exe"]]);

  const downloadR2 = environment();
  const downloadResponse = await handleDownload(request(), downloadR2.env, stripe.fetch);
  assert.equal(downloadResponse.status, 200);
  assert.equal(
    downloadResponse.headers.get("Content-Type"),
    "application/vnd.microsoft.portable-executable",
  );
  assert.match(downloadResponse.headers.get("Content-Disposition"), /ShimarisuKun_Setup\.exe/);
  assert.deepEqual(downloadR2.calls, [["get", "desktop/SHIMARISU_v2/ShimarisuKun_Setup.exe"]]);
});

test("client R2 key injection cannot change the server mapping", async () => {
  const stripe = stripeFetch();
  const r2 = environment();
  const response = await handleDownload(
    request(`session_id=${SESSION_ID}&r2_key=desktop/other/current.zip&product_id=other`),
    r2.env,
    stripe.fetch,
  );
  assert.equal(response.status, 200);
  assert.deepEqual(r2.calls, [["get", EXPECTED_KEY]]);
});

test("missing private R2 object returns not found", async () => {
  const stripe = stripeFetch();
  const r2 = environment({ hasObject: false });
  const response = await handleDownload(request(), r2.env, stripe.fetch);
  assert.equal(response.status, 404);
  assert.deepEqual(r2.calls, [["get", EXPECTED_KEY]]);
});

test("the same Session can be downloaded again without mutation", async () => {
  const stripe = stripeFetch();
  const r2 = environment();
  const first = await handleDownload(request(), r2.env, stripe.fetch);
  const second = await handleDownload(request(), r2.env, stripe.fetch);
  assert.equal(first.status, 200);
  assert.equal(second.status, 200);
  assert.deepEqual(r2.calls, [
    ["get", EXPECTED_KEY],
    ["get", EXPECTED_KEY],
  ]);
  assert.ok(r2.calls.every(([operation]) => operation === "get"));
});

test("client assets contain no Stripe Secret or private object mapping", async () => {
  const html = await readFile(new URL("../public/download/index.html", import.meta.url), "utf8");
  const js = await readFile(new URL("../public/assets/js/download.js", import.meta.url), "utf8");
  const client = `${html}\n${js}`;
  assert.doesNotMatch(client, /STRIPE_SECRET_KEY|sk_live_|desktop\/DAKE_Mail_Draft\/current\.zip/);
});

test("repriced apps keep R2 re-download access for both legacy and new Checkout Sessions", async () => {
  const cases = [
    ["dake_mansion_schedule", 980, 1980],
    ["dake_mail_attachmentextract", 500, 1980],
    ["dake_folder_overviewrename", 500, 980],
    ["dake_pdf_overview_rename", 500, 1480],
    ["dake_pdf_splitselect", 500, 980],
  ];
  for (const [itemId, legacyAmount, newAmount] of cases) {
    const expectedKey = `desktop/${itemId}/current.zip`;
    for (const amountTotal of [legacyAmount, newAmount]) {
      const stripe = stripeFetch({
        sessionValue: session({
          amount_total: amountTotal,
          currency: "jpy",
          metadata: { dake_item_id: itemId },
        }),
        paymentLinkValue: paymentLink({
          metadata: {
            dake_item_id: itemId,
            purchase_delivery_method: "stripe_session_private_r2",
          },
        }),
      });
      const r2 = environment();
      const response = await handleDownload(request(), r2.env, stripe.fetch);
      assert.equal(response.status, 200, `${itemId} @ ${amountTotal} JPY should download`);
      assert.deepEqual(r2.calls, [["get", expectedKey]]);
    }
  }
});
