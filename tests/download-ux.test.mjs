import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DOWNLOAD_JS = fs.readFileSync(path.join(ROOT, "public/assets/js/download.js"), "utf8");

function makeNode() {
  return { textContent: "", innerHTML: "", href: "", hidden: false };
}

async function runDownload({ search = "", sessionStore = new Map(), statusPayload = null, statusOk = true, appsPayload = { apps: [] } }) {
  const nodes = {
    "#download-pending": makeNode(),
    "#download-ready": makeNode(),
    "#download-error": makeNode(),
    "#download-product": makeNode(),
    "#download-lead": makeNode(),
    "#download-link": makeNode(),
    "#download-steps-title": makeNode(),
    "#download-steps": makeNode(),
    "#download-next-steps": makeNode(),
  };
  nodes["#download-ready"].hidden = true;
  nodes["#download-error"].hidden = true;
  nodes["#download-next-steps"].hidden = true;

  let replacedUrl = null;
  let localStorageTouched = false;
  const context = {
    URLSearchParams,
    encodeURIComponent,
    document: { querySelector: (sel) => nodes[sel] || null },
    location: { search },
    history: {
      replaceState(_s, _t, url) {
        replacedUrl = url;
        context.location.search = "";
      },
    },
    sessionStorage: {
      getItem: (k) => (sessionStore.has(k) ? sessionStore.get(k) : null),
      setItem: (k, v) => sessionStore.set(k, String(v)),
      removeItem: (k) => sessionStore.delete(k),
    },
    localStorage: {
      getItem() { localStorageTouched = true; return null; },
      setItem() { localStorageTouched = true; },
    },
    fetch: async (url) => {
      if (url.startsWith("/api/download-status")) {
        return { ok: statusOk, json: async () => statusPayload };
      }
      if (url === "/assets/data/apps.generated.json") {
        return { ok: true, json: async () => appsPayload };
      }
      throw new Error(`Unexpected fetch: ${url}`);
    },
  };
  context.window = context;
  vm.runInNewContext(DOWNLOAD_JS, context);
  await new Promise((r) => setTimeout(r, 20));
  return { nodes, sessionStore, replacedUrl, localStorageTouched };
}

test("first visit stores session_id in sessionStorage and F5 reload restores download and guide", async () => {
  const sessionStore = new Map();
  const payload = { itemId: "SHIMARISU_v2", title: "しまりすくん v2.0", fileName: "ShimarisuKun_Setup.exe", deliveryKind: "installer_exe" };

  const first = await runDownload({ search: "?session_id=cs_live_fixture123", sessionStore, statusPayload: payload });
  assert.equal(first.replacedUrl, "/download/");
  assert.equal(first.nodes["#download-ready"].hidden, false);
  assert.equal(first.nodes["#download-error"].hidden, true);
  assert.equal(first.nodes["#download-link"].href, "/api/download?session_id=cs_live_fixture123");
  assert.match(first.nodes["#download-next-steps"].innerHTML, /https:\/\/shimarisu\.dakeapp\.com\/guide\//);
  assert.equal(first.localStorageTouched, false);

  // Simulate F5 reload with stripped query string in same tab
  const reload = await runDownload({ search: "", sessionStore, statusPayload: payload });
  assert.equal(reload.nodes["#download-ready"].hidden, false);
  assert.equal(reload.nodes["#download-error"].hidden, true);
  assert.equal(reload.nodes["#download-link"].href, "/api/download?session_id=cs_live_fixture123");
  assert.equal(reload.localStorageTouched, false);
});

test("separate tab without session_id shows error safely and failed session clears sessionStorage", async () => {
  const emptyTab = await runDownload({ search: "", sessionStore: new Map() });
  assert.equal(emptyTab.nodes["#download-error"].hidden, false);
  assert.equal(emptyTab.nodes["#download-ready"].hidden, true);

  const expiredStore = new Map([["dake_store_dl_session_id", "cs_live_expired"]]);
  const failed = await runDownload({ search: "", sessionStore: expiredStore, statusOk: false });
  assert.equal(failed.nodes["#download-error"].hidden, false);
  assert.equal(expiredStore.size, 0);
});

test("notion_template_zip shows Notion duplication guidance without SmartScreen copy", async () => {
  const payload = { itemId: "dake_notion_card_9800", title: "DAKE名刺管理 for Notion（テンプレート単体）", fileName: "dake_notion_card_9800.zip", deliveryKind: "notion_template_zip" };
  const res = await runDownload({ search: "?session_id=cs_live_notion9800", sessionStore: new Map(), statusPayload: payload });
  assert.equal(res.nodes["#download-ready"].hidden, false);
  assert.match(res.nodes["#download-steps"].innerHTML, /Notion複製リンク/);
  assert.match(res.nodes["#download-steps"].innerHTML, /自動OCR機能は含まれません/);
  assert.doesNotMatch(res.nodes["#download-steps"].innerHTML, /SmartScreen/);
  assert.match(res.nodes["#download-next-steps"].innerHTML, /dakeapp\.com\/update\//);
  assert.match(res.nodes["#download-next-steps"].innerHTML, /contact@peakheadz\.com/);
});
