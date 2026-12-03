(() => {
  const pending = document.querySelector("#download-pending");
  const ready = document.querySelector("#download-ready");
  const error = document.querySelector("#download-error");
  const product = document.querySelector("#download-product");
  const lead = document.querySelector("#download-lead");
  const link = document.querySelector("#download-link");
  const stepsTitle = document.querySelector("#download-steps-title");
  const stepsList = document.querySelector("#download-steps");

  const escapeHtml = (value) =>
    String(value)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");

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
    const sessionId = new URLSearchParams(window.location.search).get("session_id") || "";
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

      product.textContent = data.title;
      link.href = `/api/download?${query}`;
      applyDeliveryGuidance(data);
      pending.hidden = true;
      error.hidden = true;
      ready.hidden = false;
      window.history.replaceState({}, "", "/download/");
    } catch (_error) {
      showError();
    }
  };

  verify();
})();
