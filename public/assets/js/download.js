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
    if (itemId === "dake_notion_card_9800") return "https://dakeapp.com/notion-card/";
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
      : itemId === "dake_notion_card_9800"
        ? "DAKE名刺管理 for Notion の案内ページを見る"
        : itemId && itemId.startsWith("DAKE_Pack_")
          ? "DAKEシリーズの選び方・活用ガイドを見る"
          : "このアプリの使い方ページを見る";
    nextSteps.innerHTML = [
      "<h3>保存・再ダウンロード・更新のご案内</h3>",
      "<ul>",
      "<li><strong>今すぐ保存してください：</strong>この画面を閉じると再表示には確認が必要になります。ダウンロードしたファイルはPCの分かりやすい場所へ保管してください。</li>",
      '<li><strong>再ダウンロード・更新版の受け取り：</strong>Stripeの領収書メール（決済日時・メールアドレス）を添えて <a href="mailto:contact@peakheadz.com">contact@peakheadz.com</a> へご連絡いただければ、決済確認のうえ無償で再案内します。</li>',
      '<li><strong>更新情報：</strong>修正版や更新履歴は <a href="https://dakeapp.com/update/" rel="noopener">dakeapp.com/update/</a> で公開します。</li>',
      `<li><a href="${escapeHtml(guideUrl)}" rel="noopener">${escapeHtml(guideLabel)}</a></li>`,
      "</ul>",
    ].join("");
    nextSteps.hidden = false;
  };

  const applyDeliveryGuidance = (data) => {
    if (data.deliveryKind === "notion_template_zip") {
      if (lead) {
        lead.textContent = "購入を確認しました。下のボタンからNotionテンプレート導入キット（ZIP）をダウンロードしてください。";
      }
      if (link) {
        link.textContent = "導入キット（ZIP）をダウンロード";
      }
      if (stepsTitle) {
        stepsTitle.textContent = "Notionでの利用開始までの3ステップ";
      }
      if (stepsList) {
        stepsList.innerHTML = [
          "<li>ダウンロードしたZIPファイルを展開し、中のガイド（PDF / テキスト）を開いてください。</li>",
          "<li>ガイド記載のNotion複製リンクを開き、ご自身のNotionワークスペースへ「複製」してください（自動OCR機能は含まれません。9,800円プランはセルフ導入です）。</li>",
          '<li>複製できない・アクセスできない場合は、Stripeの領収書メールを添えて <a href="mailto:contact@peakheadz.com">contact@peakheadz.com</a> までご連絡ください。</li>',
        ].join("");
      }
      return;
    }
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
        `<li><code>${fileName}</code> を実行してインストールします（管理者権限不要）。SmartScreen警告が出た場合はいったん止め、DAKE Store公式の購入後ダウンロードページからの入手物か確認してください。会社PCではIT担当者へご確認ください。</li>`,
        "<li><code>Alt + Shift + S</code> でいつでも呼び出せます。</li>",
        "<li>アンインストールはWindowsの「インストールされているアプリ」から可能です。</li>",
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
