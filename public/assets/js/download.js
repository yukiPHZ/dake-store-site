(() => {
  const SESSION_STORAGE_KEY = "dake_store_dl_session_id";
  const pending = document.querySelector("#download-pending");
  const ready = document.querySelector("#download-ready");
  const error = document.querySelector("#download-error");
  const product = document.querySelector("#download-product");
  const lead = document.querySelector("#download-lead");
  const link = document.querySelector("#download-link");
  const stepsTitle = document.querySelector("#download-steps-title");
  const stepsList = document.querySelector("#download-steps");
  const nextSteps = document.querySelector("#download-next-steps");

  const escapeHtml = (value) =>
    String(value)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");

  const normalizeKey = (value) =>
    String(value || "")
      .toLowerCase()
      .normalize("NFKC")
      .replace(/[^a-z0-9]+/g, "");

  const safeReadSession = () => {
    try {
      return window.sessionStorage?.getItem(SESSION_STORAGE_KEY) || "";
    } catch (_error) {
      return "";
    }
  };

  const safeWriteSession = (sessionId) => {
    try {
      window.sessionStorage?.setItem(SESSION_STORAGE_KEY, sessionId);
    } catch (_error) {
      // sessionStorage may be blocked in strict private contexts.
    }
  };

  const safeClearSession = () => {
    try {
      window.sessionStorage?.removeItem(SESSION_STORAGE_KEY);
    } catch (_error) {
      // ignore
    }
  };

  const resolveGuideUrl = async (itemId) => {
    if (!itemId) return "https://dakeapp.com/apps/";
    if (itemId === "SHIMARISU_v2") return "https://shimarisu.dakeapp.com/guide/";
    if (itemId.startsWith("DAKE_Pack_")) return "https://dakeapp.com/guide/";
    try {
      const response = await fetch("/assets/data/apps.generated.json", { cache: "no-store" });
      if (!response.ok) return "https://dakeapp.com/apps/";
      const data = await response.json();
      const targetKey = normalizeKey(itemId);
      const hit = (data.apps || []).find((app) =>
        [app.app_key, app.folder_name, app.slug].map(normalizeKey).includes(targetKey),
      );
      if (hit && hit.detail_url) return hit.detail_url;
    } catch (_error) {
      // fall through
    }
    return "https://dakeapp.com/apps/";
  };

  const renderNextSteps = async (itemId) => {
    if (!nextSteps) return;
    const guideUrl = await resolveGuideUrl(itemId);
    const guideLabel = itemId === "SHIMARISU_v2"
      ? "しまりすくん v2.0 導入・安心設計ガイド＆FAQを見る"
      : itemId && itemId.startsWith("DAKE_Pack_")
        ? "DAKEシリーズの選び方・活用ガイドを見る"
        : "このアプリの使い方ページを見る";
    nextSteps.innerHTML = [
      "<h3>購入後のガイド・他の道具</h3>",
      "<ul>",
      `<li><a href="${escapeHtml(guideUrl)}" rel="noopener">${escapeHtml(guideLabel)}</a></li>`,
      '<li>他の道具も見る：<a href="https://dakeapp.com/apps/" rel="noopener">DAKE PCアプリ一覧</a> ／ <a href="https://shimarisu.dakeapp.com/" rel="noopener">しまりすくん v2.0</a></li>',
      "</ul>",
    ].join("");
    nextSteps.hidden = false;
  };

  const applyDeliveryGuidance = (data) => {
    if (data.deliveryKind !== "installer_exe") return;
    const fileName = escapeHtml(data.fileName || "Setup.exe");
    if (lead) {
      lead.textContent = `購入を確認しました。下のボタンからインストーラー（${data.fileName || "Setup.exe"}）をダウンロードしてください。`;
    }
    if (link) {
      link.textContent = "インストーラー（.exe）をダウンロード";
    }
    if (stepsTitle) {
      stepsTitle.textContent = "インストールから起動までの3ステップ";
    }
    if (stepsList) {
      stepsList.innerHTML = [
        `<li><code>${fileName}</code> を実行してインストール（管理者権限不要）→ SmartScreen表示時は<strong>「詳細情報」→「実行」</strong></li>`,
        "<li><code>Alt + Shift + S</code> でいつでも呼び出し</li>",
        "<li>アンインストールはWindowsの「インストールされているアプリ」から可能</li>",
      ].join("");
    }
  };

  const showError = () => {
    pending.hidden = true;
    ready.hidden = true;
    error.hidden = false;
  };

  const verify = async () => {
    const querySessionId = new URLSearchParams(window.location.search).get("session_id") || "";
    const sessionId = querySessionId || safeReadSession();
    if (!sessionId) {
      showError();
      return;
    }

    try {
      const query = `session_id=${encodeURIComponent(sessionId)}`;
      const response = await fetch(`/api/download-status?${query}`, {
        cache: "no-store",
        credentials: "same-origin",
      });
      if (!response.ok) throw new Error("purchase_not_verified");
      const data = await response.json();
      if (!data.title) throw new Error("purchase_not_verified");

      safeWriteSession(sessionId);
      product.textContent = data.title;
      link.href = `/api/download?${query}`;
      applyDeliveryGuidance(data);
      pending.hidden = true;
      error.hidden = true;
      ready.hidden = false;
      if (querySessionId && window.history && typeof window.history.replaceState === "function") {
        window.history.replaceState({}, "", "/download/");
      }
      await renderNextSteps(data.itemId || "");
    } catch (_error) {
      safeClearSession();
      showError();
    }
  };

  verify();
})();
