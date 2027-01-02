const DATA_URL = "/assets/data/store_products.generated.json";
const APPS_DATA_URL = "/assets/data/apps.generated.json";
const SUPPORT_EMAIL = "contact@peakheadz.com";

const PACK_META = {
  SHIMARISU_v2: {
    order: 0,
    badge: "製品版・Windows 11 インストーラー",
    summary: "書類整理・日程カレンダー・メール準備の3本柱を1つに統合。完全オフライン動作・商用/業務利用想定のライセンス構成、Alt + Shift + S で瞬間呼び出しできるオールインワン実務デスクトップ。",
  },
  DAKE_Pack_Document: {
    order: 1,
    badge: "10本収録（有料9本6,440円相当・3,460円お得）",
    summary: "有料9本合計6,440円相当 → 2,980円（3,460円お得／無料版「DakePDF結合」も同梱の計10本）。PDF差し込み・並べ替え・分割・圧縮・俯瞰リネーム・フォルダ整理などをまとめて収録。",
  },
  DAKE_Pack_Mail: {
    order: 2,
    badge: "3本収録・520円お得",
    summary: "Outlookメール抽出・アドレス整形・CSVから個別下書き作成の3本を収録（単体合計1,500円相当）。",
  },
};

const DISCONTINUED_PRODUCTS = {
  SHIMARISU_Pack: {
    title: "しまりすくん 実務判断Pack（旧版 v1.0系）",
    successorId: "SHIMARISU_v2",
    successorTitle: "しまりすくん v2.0",
    note: "「しまりすくん v2.0」の正式リリースに伴い、旧版 v1.0（SHIMARISU_Pack）の開発および新規販売は終了しました。新規のご購入は後継の「しまりすくん v2.0」をご利用ください。",
  },
};

const FEATURED_APP_ORDER = [
  "dake_pdf_insert",
  "dake_folder_overviewrename",
  "dake_pdf_overview_rename",
  "dake_pdf_reorder",
  "dake_pdf_splitselect",
  "dake_pdf_compress",
  "dake_pdf_extract",
  "dake_pdf_rename",
  "dake_pdf_splitone",
  "dake_pdf_toimages",
  "dake_image_topdf",
  "dake_image_resize",
  "DAKE_Image_PasteA4",
  "dake_pdf_merge",
  "dake_pdf_viewer",
  "dake_pdf_crop",
  "dake_pdf_marker",
  "dake_pdf_lookhere",
  "dake_pdf_checkstamp",
  "DAKE_Image_BatchPDF",
  "dake_folder_list",
  "DAKE_Backup",
  "dake_document_cover",
  "dake_fax_cover",
  "dake_mail_list",
  "DAKE_Mail_Address_Format",
  "DAKE_Mail_Draft",
  "dake_mail_allstaff",
];

const BUNDLED_EXE_TO_ID = {
  "dake_pdf_merge": "dake_pdf_merge",
  "dakepdf_merge.exe": "dake_pdf_merge",
  "dakepdf_compress.exe": "dake_pdf_compress",
  "dakepdf_split_one.exe": "dake_pdf_splitone",
  "dakepdf_toimages.exe": "dake_pdf_toimages",
  "dakeimage_topdf.exe": "dake_image_topdf",
  "dakeimage_resize.exe": "dake_image_resize",
};

const state = {
  products: [],
  apps: [],
  filteredType: "all",
  filteredCategory: "all",
  searchQuery: "",
  sourcePolicy: "",
  doNotEdit: false,
};

const nullish = (value) => value === null || value === undefined || value === "";

const yen = (value) => {
  if (nullish(value)) return "価格未設定";
  const number = Number(value);
  if (Number.isFinite(number)) return `${number.toLocaleString("ja-JP")}円`;
  return String(value);
};

const typeLabel = (type) => {
  const labels = {
    app: "アプリ",
    pack: "Pack",
    shimarisu_pack: "SHIMARISU Pack",
  };
  return labels[type] || type || "unknown";
};

const text = (value, fallback = "未設定") => {
  if (Array.isArray(value)) return value.filter(Boolean).join(" / ") || fallback;
  return nullish(value) ? fallback : String(value);
};

const productInitial = (product) => {
  const title = text(product.short_title || product.title, "DAKE");
  return title.replace(/^Dake/i, "").trim().slice(0, 2) || "D";
};

const safeProductId = (product) => {
  const value = product && product.id;
  const normalized = String(value || "")
    .toLowerCase()
    .normalize("NFKC")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 80);
  return /^[a-z][a-z0-9_]{2,79}$/.test(normalized) ? normalized : "";
};

const itemCategory = (product) => {
  const normalized = String((product && product.type) || "")
    .toLowerCase()
    .normalize("NFKC")
    .replace(/[^a-z0-9_]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 64);
  return /^[a-z][a-z0-9_-]{1,63}$/.test(normalized) ? normalized : "";
};

const marketObserverProductAttrs = (product) => {
  const productId = safeProductId(product);
  const category = itemCategory(product);
  const attrs = [];
  if (productId) attrs.push(`data-market-observer-product-id="${escapeHtml(productId)}"`);
  if (category) attrs.push(`data-market-observer-item-category="${escapeHtml(category)}"`);
  return attrs.join(" ");
};

const imageCandidate = (product) => {
  const src = product.thumbnail || product.image;
  if (!src) return "";
  if (src.startsWith("http://") || src.startsWith("https://") || src.startsWith("/")) return src;
  if (product.id) return `/assets/images/products/${encodeURIComponent(product.id)}/thumbnail.jpg`;
  return "";
};

const escapeHtml = (value) =>
  String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

const visual = (product, className) => {
  const src = imageCandidate(product);
  if (!src) {
    return `<div class="${className}" aria-hidden="true"><span>${productInitial(product)}</span></div>`;
  }
  return `<div class="${className}"><img src="${src}" alt="${escapeHtml(text(product.title, "商品画像"))}" loading="lazy" onerror="this.parentElement.innerHTML='<span>${productInitial(product)}</span>';" /></div>`;
};

const statusLine = () => document.querySelector("#store-status");

const setStatus = (message) => {
  const node = statusLine();
  if (node) node.textContent = message;
};

const isPublicProduct = (product) =>
  product.status === "available" &&
  product.payment_status === "stripe_ready" &&
  Boolean(product.stripe_payment_link);

const purchaseAction = (product) => {
  if (!product.stripe_payment_link) return "";
  const trackingAttrs = marketObserverProductAttrs(product);
  return `<a class="action-link primary" href="${escapeHtml(product.stripe_payment_link)}" rel="noopener" target="_blank" ${trackingAttrs}>購入する</a>`;
};

const isPackProduct = (product) =>
  Boolean(product && (product.type === "pack" || product.type === "shimarisu_pack"));

const isInstallerProduct = (product) =>
  Boolean(product && product.id === "SHIMARISU_v2");

const deliveryNotice = (product) => {
  if (!product || !product.stripe_payment_link) return "";
  if (isInstallerProduct(product)) {
    return `
      <p class="purchase-note">
        Stripe決済完了後の案内ページからインストーラー（ShimarisuKun_Setup.exe）を直接ダウンロードできます（管理者権限不要）。
      </p>
    `;
  }
  if (isPackProduct(product)) {
    return `
      <p class="purchase-note">
        Stripe決済完了後の案内ページからPack ZIPをダウンロードできます。ZIPを解凍してご利用ください。
      </p>
    `;
  }
  return `
    <p class="purchase-note">
      Stripe決済完了後の案内ページからZIPをダウンロードできます。
    </p>
  `;
};

const formatMultiline = (value, fallback = "未設定") =>
  escapeHtml(text(value, fallback)).replaceAll("\n", "<br>");

const sourceFolder = (product) => {
  const source = (product && product.source_original) || "";
  const parts = source.replaceAll("\\", "/").split("/");
  const originalIndex = parts.lastIndexOf("ORIGINAL.md");
  if (originalIndex > 0) return parts[originalIndex - 1];
  return "";
};

const normalizeKey = (value) =>
  String(value || "")
    .toLowerCase()
    .normalize("NFKC")
    .replace(/[^a-z0-9]+/g, "");

const resolveIncludedProduct = (entry) => {
  if (!entry) return null;
  const folder = String(entry.folder || "").replaceAll("`", "").trim();
  const original = String(entry.original || "").replaceAll("`", "").trim();
  const itemText = String(entry.item || entry.name || "").replaceAll("`", "").trim();
  const exeBasename = itemText.split("/").pop().toLowerCase();

  if (BUNDLED_EXE_TO_ID[exeBasename]) {
    const byExe = state.products.find((p) => p.id === BUNDLED_EXE_TO_ID[exeBasename]);
    if (byExe) return byExe;
  }

  return (
    state.products.find((p) => {
      if (p.type !== "app") return false;
      if (original && p.source_original === original) return true;
      if (folder && sourceFolder(p) === folder) return true;
      if (itemText && (p.title === itemText || p.short_title === itemText)) return true;
      return false;
    }) || null
  );
};

const packsContainingProduct = (product) => {
  if (!product || product.type !== "app") return [];
  return state.products
    .filter(isPackProduct)
    .filter((pack) => {
      const items = Array.isArray(pack.included_items) ? pack.included_items : [];
      return items.some((entry) => {
        const matched = resolveIncludedProduct(entry);
        return matched && matched.id === product.id;
      });
    })
    .sort((a, b) => (PACK_META[a.id]?.order ?? 99) - (PACK_META[b.id]?.order ?? 99));
};

const includedItemsSection = (product) => {
  const items = Array.isArray(product && product.included_items) ? product.included_items : [];
  if (!items.length) return "";
  const listItems = items
    .map((entry) => {
      const name = entry.item || entry.name || entry.folder || "";
      const role = entry.role || "";
      if (!name) return "";
      const linked = resolveIncludedProduct(entry);
      const labelHtml = linked
        ? `<a class="included-link" href="/product/?id=${encodeURIComponent(linked.id)}"><strong>${escapeHtml(name)}</strong></a>`
        : `<strong>${escapeHtml(name)}</strong>`;
      return `<li>${labelHtml}${role ? ` — ${escapeHtml(role)}` : ""}</li>`;
    })
    .filter(Boolean)
    .join("");
  if (!listItems) return "";
  return `
    <h3>同梱アプリ・構成物</h3>
    <ul class="included-list">${listItems}</ul>
  `;
};

const trustChecklistBox = (product = null) => {
  const deliveryPoint = isInstallerProduct(product)
    ? "<li><strong>決済直後にインストーラー（.exe）を即時ダウンロード</strong> — 決済完了画面からすぐ取得でき、管理者権限不要でインストールできます（買い切り・月額課金なし／アンインストールはWindowsの「インストールされているアプリ」から可能）。</li>"
    : "<li><strong>決済直後にZIPを即時ダウンロード</strong> — 決済完了画面からすぐ取得でき、解凍してインストール不要で起動できます（買い切り・月額課金なし）。</li>";
  return `
  <section class="trust-box" aria-label="購入前の安心ポイント">
    <h3>ご購入前の安心ポイント</h3>
    <ul>
      <li><strong>Stripe安全決済・会員登録不要</strong> — クレジットカード等でそのまま購入でき、領収書メールが自動送付されます。</li>
      ${deliveryPoint}
      <li><strong>完全ローカル処理</strong> — 社外秘のPDFや画像・フォルダ内容を外部サーバーへ送信しません。</li>
      <li><strong>初回起動時のWindows警告について</strong> — 初回起動時にWindowsの保護画面（SmartScreen）が表示される場合があります。セキュリティ機能の無効化や無条件の警告回避は行わず、DAKE Store公式ダウンロードページから入手したファイルであること、ファイル整合性（サイズ・SHA-256）、および組織のITポリシーをご確認のうえご利用ください。</li>
      <li><strong>サポート窓口</strong> — ダウンロードや起動でお困りの際は <a href="mailto:${SUPPORT_EMAIL}">${SUPPORT_EMAIL}</a> までご連絡ください。</li>
    </ul>
  </section>
`;
};

const containingPacksSection = (product) => {
  const packs = packsContainingProduct(product);
  const cards = packs
    .map((pack) => {
      const meta = PACK_META[pack.id] || {};
      const badge = meta.badge ? `<span class="pill pack-badge">${escapeHtml(meta.badge)}</span>` : "";
      const summary = meta.summary || text(pack.catch || pack.description, "");
      return `
        <div class="pack-upsell-item">
          <div class="pack-upsell-head">
            ${badge}
            <strong>${escapeHtml(text(pack.title))}（${escapeHtml(yen(pack.price))}）</strong>
          </div>
          <p>${escapeHtml(summary)}</p>
          <a class="action-link" href="/product/?id=${encodeURIComponent(pack.id)}">このアプリを含むお得なパックを見る</a>
        </div>
      `;
    })
    .join("");

  const cats = productCategories(product);
  const isShimarisuRelevant =
    product &&
    product.type === "app" &&
    product.id !== "SHIMARISU_v2" &&
    cats.some((c) => c === "pdf" || c === "docs" || c === "mail" || c === "realestate");
  const shimarisu = isShimarisuRelevant ? state.products.find((p) => p.id === "SHIMARISU_v2") : null;
  const shimarisuCard = shimarisu
    ? `
        <div class="pack-upsell-item">
          <div class="pack-upsell-head">
            <span class="pill pack-badge">上位統合版</span>
            <strong>${escapeHtml(text(shimarisu.title))}（${escapeHtml(yen(shimarisu.price))}）</strong>
          </div>
          <p>書類・ファイル整理、2か月カレンダー・工程表PDF、自動送信しないメール準備の3本柱を1画面でまとめて使うなら、統合版も選べます。</p>
          <a class="action-link" href="/product/?id=SHIMARISU_v2">統合版（しまりすくん v2.0）を見る</a>
        </div>
      `
    : "";

  if (!cards && !shimarisuCard) return "";
  const heading = cards ? "このアプリを含むお得なパック・上位統合版" : "上位統合版のご案内";
  return `
    <section class="pack-upsell" aria-label="収録パック・上位統合版のご案内">
      <h3>${heading}</h3>
      ${cards}
      ${shimarisuCard}
    </section>
  `;
};

const freeMergeNotice = (product) => {
  if (!product || product.id !== "dake_pdf_merge") return "";
  return `
    <div class="supporter-notice">
      <p><strong>応援購入版（無料版あり）</strong>：アプリ本体は無料配布版と同一機能です。まずは無料で試したい方は <a href="https://dakeapp.com/apps/pdf-merge/" rel="noopener">無料版ダウンロードページ（dakeapp.com）</a> をご利用ください。</p>
    </div>
  `;
};

const tagList = (tags, className = "tag-list") => {
  const values = Array.isArray(tags) ? tags.filter(Boolean) : [];
  if (!values.length) return "";
  return `<div class="${className}">${values.map((tag) => `<span class="pill">${escapeHtml(tag)}</span>`).join("")}</div>`;
};

const productCategories = (product) => {
  if (isPackProduct(product)) return ["pack"];
  const id = String(product.id || "").toLowerCase();
  const cat = String(product.category || "");
  const out = new Set();

  if (id.includes("pdf") || cat.includes("PDF")) out.add("pdf");
  if (
    id.includes("folder") ||
    id.includes("backup") ||
    id.includes("cover") ||
    id === "dake_pdf_overview_rename" ||
    id === "dake_pdf_rename" ||
    cat.includes("フォルダ") ||
    cat.includes("ファイル") ||
    cat.includes("書類") ||
    cat.includes("バックアップ")
  ) {
    out.add("docs");
  }
  if (id.includes("image") || id.includes("screen") || cat.includes("画像") || cat.includes("スクリーンショット")) {
    out.add("image");
  }
  if (id.includes("mail") || cat.includes("メール")) {
    out.add("mail");
  }
  if (
    id.includes("price") ||
    id.includes("reform") ||
    id.includes("mansion") ||
    id.includes("calendar") ||
    id.includes("year") ||
    cat.includes("計算") ||
    cat.includes("進捗") ||
    cat.includes("年数") ||
    cat.includes("作業補助")
  ) {
    out.add("realestate");
  }
  if (id.includes("memo") || id.includes("timer") || cat.includes("メモ") || cat.includes("時間")) {
    out.add("memo");
  }
  if (out.size === 0) out.add("memo");
  return Array.from(out);
};

const sortCatalogProducts = (items) => {
  const rankMap = new Map(FEATURED_APP_ORDER.map((id, idx) => [id, idx]));
  return items.slice().sort((a, b) => {
    const aPack = isPackProduct(a) ? 0 : 1;
    const bPack = isPackProduct(b) ? 0 : 1;
    if (aPack !== bPack) return aPack - bPack;
    if (aPack === 0) {
      return (PACK_META[a.id]?.order ?? 99) - (PACK_META[b.id]?.order ?? 99);
    }
    const aRank = rankMap.has(a.id) ? rankMap.get(a.id) : 999;
    const bRank = rankMap.has(b.id) ? rankMap.get(b.id) : 999;
    if (aRank !== bRank) return aRank - bRank;
    return String(a.title || a.id).localeCompare(String(b.title || b.id), "ja");
  });
};

async function loadProducts() {
  const response = await fetch(DATA_URL, { cache: "no-store" });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const data = await response.json();
  state.sourcePolicy = data.source_policy || "";
  state.doNotEdit = data.do_not_edit === true;
  state.products = sortCatalogProducts((data.items || []).filter(isPublicProduct));
}

async function loadApps() {
  try {
    const response = await fetch(APPS_DATA_URL, { cache: "no-store" });
    if (!response.ok) return;
    const data = await response.json();
    state.apps = Array.isArray(data.apps) ? data.apps : [];
  } catch (_error) {
    state.apps = [];
  }
}

function packCard(pack) {
  const detailUrl = `/product/?id=${encodeURIComponent(pack.id)}`;
  const action = purchaseAction(pack);
  const trackingAttrs = marketObserverProductAttrs(pack);
  const meta = PACK_META[pack.id] || {};
  const badge = meta.badge || typeLabel(pack.type);
  const summary = meta.summary || text(pack.catch || pack.description, "DAKEのセット商品です。");

  return `
    <article class="product-card pack-card" ${trackingAttrs}>
      ${visual(pack, "product-visual")}
      <div class="product-body">
        <div class="meta-row">
          <span class="pill pack-badge">${escapeHtml(badge)}</span>
        </div>
        <h3>${escapeHtml(text(pack.title, "商品名未設定"))}</h3>
        <p>${escapeHtml(summary)}</p>
        <div class="price">${escapeHtml(yen(pack.price))}</div>
        <div class="card-actions">
          <a class="action-link" href="${detailUrl}" data-market-observer-event="select_item" ${trackingAttrs}>収録内容を見る</a>
          ${action}
        </div>
      </div>
    </article>
  `;
}

function productCard(product) {
  const detailUrl = `/product/?id=${encodeURIComponent(product.id)}`;
  const action = purchaseAction(product);
  const trackingAttrs = marketObserverProductAttrs(product);
  const isSupporter = product.id === "dake_pdf_merge";
  const supporterPill = isSupporter ? `<span class="pill supporter-pill">応援購入版（無料版あり）</span>` : "";
  const supporterLink = isSupporter
    ? `<p class="supporter-card-note">機能は無料版と同一です。<a href="https://dakeapp.com/apps/pdf-merge/" rel="noopener">無料版はこちら</a></p>`
    : "";

  return `
    <article class="product-card" ${trackingAttrs}>
      ${visual(product, "product-visual")}
      <div class="product-body">
        <div class="meta-row">
          <span class="pill">${escapeHtml(typeLabel(product.type))}</span>
          <span class="pill">${escapeHtml(text(product.category, "カテゴリ未設定"))}</span>
          ${supporterPill}
        </div>
        <h2>${escapeHtml(text(product.title, "商品名未設定"))}</h2>
        <p>${escapeHtml(text(product.catch || product.description, "DAKEの商品です。"))}</p>
        ${supporterLink}
        <div class="price">${escapeHtml(yen(product.price))}</div>
        <div class="card-actions">
          <a class="action-link" href="${detailUrl}" data-market-observer-event="select_item" ${trackingAttrs}>詳細</a>
          ${action}
        </div>
      </div>
    </article>
  `;
}

function renderFeaturedPacks() {
  const container = document.querySelector("#featured-pack-grid");
  if (!container) return;
  const packs = state.products
    .filter(isPackProduct)
    .sort((a, b) => (PACK_META[a.id]?.order ?? 99) - (PACK_META[b.id]?.order ?? 99));
  container.innerHTML = packs.map(packCard).join("");
}

function matchesSearch(product, query) {
  if (!query) return true;
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  const haystack = [
    product.id,
    product.title,
    product.short_title,
    product.catch,
    product.description,
    product.category,
    ...(Array.isArray(product.tags) ? product.tags : []),
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  return needle.split(/\s+/).every((part) => haystack.includes(part));
}

function renderList() {
  const grid = document.querySelector("#product-grid");
  if (!grid) return;

  const hasFeaturedPacks = Boolean(document.querySelector("#featured-pack-grid"));
  const hasSearch = Boolean(state.searchQuery.trim());
  const products = state.products.filter((item) => {
    if (state.filteredCategory !== "all") {
      if (!productCategories(item).includes(state.filteredCategory)) return false;
    } else if (state.filteredType !== "all") {
      if (item.type !== state.filteredType) return false;
    } else if (hasFeaturedPacks && !hasSearch && isPackProduct(item)) {
      return false;
    }
    return matchesSearch(item, state.searchQuery);
  });

  grid.innerHTML = products.map(productCard).join("");
  setStatus(products.length ? `${products.length}件を表示中` : "条件に一致する商品が見つかりませんでした。");
}

function setupFilters() {
  const categoryButtons = document.querySelectorAll("[data-category]");
  categoryButtons.forEach((button) => {
    button.addEventListener("click", () => {
      state.filteredCategory = button.dataset.category || "all";
      categoryButtons.forEach((item) => item.classList.toggle("is-active", item === button));
      renderList();
    });
  });

  const typeButtons = document.querySelectorAll("[data-filter]");
  typeButtons.forEach((button) => {
    button.addEventListener("click", () => {
      state.filteredType = button.dataset.filter || "all";
      typeButtons.forEach((item) => item.classList.toggle("is-active", item === button));
      renderList();
    });
  });

  const searchInput = document.querySelector("#store-search");
  if (searchInput) {
    searchInput.addEventListener("input", () => {
      state.searchQuery = searchInput.value || "";
      renderList();
    });
  }
}

const findAppForProduct = (product) => {
  if (!product) return null;
  if (product.id === "SHIMARISU_v2" || product.type === "shimarisu_pack") {
    return { detail_url: "https://shimarisu.dakeapp.com/", guide_url: "https://shimarisu.dakeapp.com/guide/" };
  }
  if (product.type !== "app") return null;
  const productKeys = [
    product.source_original,
    sourceFolder(product),
    product.id,
  ].map(normalizeKey);

  return (
    state.apps.find((app) => {
      const appKeys = [
        app.source_original,
        app.folder_name,
        app.app_key,
        app.slug,
      ].map(normalizeKey);
      return productKeys.some((key) => key && appKeys.includes(key));
    }) || null
  );
};

const detailAction = (product) => {
  const app = findAppForProduct(product);
  if (!app || !app.detail_url) return "";
  if (product && (product.id === "SHIMARISU_v2" || product.type === "shimarisu_pack")) {
    const guideLink = app.guide_url
      ? `<a class="action-link" href="${escapeHtml(app.guide_url)}" rel="noopener">導入・FAQを見る</a>`
      : "";
    return `<a class="action-link" href="${escapeHtml(app.detail_url)}" rel="noopener">公式ページを見る</a>${guideLink}`;
  }
  return `<a class="action-link" href="${escapeHtml(app.detail_url)}">詳しい使い方を見る</a>`;
};

const SHIMARISU_V2_SCREENS = [
  {
    src: "/assets/images/products/SHIMARISU_v2/ui-01-home.webp",
    alt: "しまりすくん v2.0 のホーム画面。資料整理、カレンダー、メール下書きの3機能へアクセスできるナビゲーションを表示",
    caption: "1. ホーム（3機能を1画面に集約）",
  },
  {
    src: "/assets/images/products/SHIMARISU_v2/ui-02-docs.webp",
    alt: "しまりすくん v2.0 の資料整理画面。物件資料フォルダを解析し、分類候補とリネーム案を一覧表示",
    caption: "2. 資料整理（自動分類・リネーム案）",
  },
  {
    src: "/assets/images/products/SHIMARISU_v2/ui-03-calendar.webp",
    alt: "しまりすくん v2.0 のカレンダー画面。日本の祝日と定休日を表示し、不動産スケジュールを整理",
    caption: "3. カレンダー（祝日・定休日対応）",
  },
  {
    src: "/assets/images/products/SHIMARISU_v2/ui-04-mail.webp",
    alt: "しまりすくん v2.0 のメール下書き画面。テンプレート選択と差し込み項目からClassic Outlook下書きを作成",
    caption: "4. メール下書き（テンプレ・Outlook連携）",
  },
];

const shimarisuScreensSection = (product) => {
  if (!product || (product.id !== "SHIMARISU_v2" && product.type !== "shimarisu_pack")) {
    return "";
  }
  const cards = SHIMARISU_V2_SCREENS.map(
    (shot) => `
      <figure class="detail-screen-card">
        <a href="${escapeHtml(shot.src)}" target="_blank" rel="noopener">
          <img src="${escapeHtml(shot.src)}" alt="${escapeHtml(shot.alt)}" width="1280" height="720" loading="lazy">
        </a>
        <figcaption>${escapeHtml(shot.caption)}</figcaption>
      </figure>
    `,
  ).join("");
  return `
    <section class="detail-screens" aria-labelledby="detail-screens-heading">
      <h3 id="detail-screens-heading">実画面プレビュー（v2.0）</h3>
      <p class="detail-screens-note">65秒の操作デモ動画（音声が出ます）と、ダミーデータで動作させた実画面です。</p>
      <div style="margin:12px 0 20px;border-radius:12px;overflow:hidden;border:1px solid rgba(15,23,42,0.12);background:#0b1930;">
        <video controls preload="metadata" playsinline poster="/assets/images/products/SHIMARISU_v2/shimarisu-v2-demo-poster.webp" width="1280" height="720" style="width:100%;height:auto;display:block;">
          <source src="/assets/media/shimarisu-v2-demo-web.mp4" type="video/mp4">
          お使いのブラウザは動画再生に対応していません。
        </video>
      </div>
      <div class="detail-screens-grid">${cards}</div>
    </section>
  `;
};

const findProduct = (id) => {
  if (!id) return null;
  return (
    state.products.find((item) => item.id === id) ||
    state.products.find((item) => sourceFolder(item) === id) ||
    null
  );
};

const discontinuedDetailHtml = (id) => {
  const entry = id && DISCONTINUED_PRODUCTS[id];
  if (!entry) return "";
  const successorUrl = `/product/?id=${encodeURIComponent(entry.successorId)}`;
  return `
    <section class="detail-panel">
      <div class="meta-row">
        <span class="pill">販売終了（アーカイブ）</span>
      </div>
      <h2>${escapeHtml(entry.title)}</h2>
      <p>${escapeHtml(entry.note)}</p>
      <div class="detail-actions">
        <a class="action-link primary" href="${successorUrl}">${escapeHtml(entry.successorTitle)} を見る</a>
        <a class="action-link" href="/">Store一覧へ戻る</a>
      </div>
    </section>
  `;
};

function renderDetail() {
  const detail = document.querySelector("#product-detail");
  if (!detail) return;

  const id = new URLSearchParams(location.search).get("id");
  const product = findProduct(id);

  if (!product && id && DISCONTINUED_PRODUCTS[id]) {
    document.title = `販売終了: ${DISCONTINUED_PRODUCTS[id].title} | DAKE Store`;
    setStatus("この商品は新規販売を終了しました。");
    detail.innerHTML = discontinuedDetailHtml(id);
    return;
  }

  if (!id || !product) {
    setStatus("商品が見つかりませんでした。");
    detail.innerHTML = `<section class="detail-panel"><h1>商品が見つかりませんでした。</h1><p>商品一覧から選び直してください。</p><p><a class="action-link" href="/">Storeへ戻る</a></p></section>`;
    return;
  }

  document.title = `${text(product.title)}（${yen(product.price)}） | DAKE Store`;
  const action = purchaseAction(product);
  const detailLink = detailAction(product);
  const tags = tagList(product.tags);
  const version = nullish(product.version) ? "" : `<span class="pill">v${escapeHtml(text(product.version))}</span>`;
  const disclaimer = text(product.disclaimer, "各ツールは作業補助を目的としたものです。重要なファイルは事前にバックアップしてください。");

  detail.innerHTML = `
    ${visual(product, "detail-visual")}
    <section class="detail-panel">
      <div class="meta-row">
        <span class="pill">${escapeHtml(typeLabel(product.type))}</span>
        <span class="pill">${escapeHtml(text(product.category, "カテゴリ未設定"))}</span>
        ${version}
      </div>
      <h1>${escapeHtml(text(product.title, "商品名未設定"))}</h1>
      <p class="detail-catch">${escapeHtml(text(product.catch || product.description, "DAKEの商品です。"))}</p>
      <div class="price">${escapeHtml(yen(product.price))}</div>
      ${tags}
      ${freeMergeNotice(product)}
      <div class="detail-actions">${detailLink}${action}</div>
      ${deliveryNotice(product)}
      <div class="detail-copy">
        <h3>説明</h3>
        <p>${formatMultiline(product.description, "DAKEの商品です。")}</p>
        ${includedItemsSection(product)}
        <h3>注意事項</h3>
        <p>${formatMultiline(disclaimer)}</p>
      </div>
      ${trustChecklistBox(product)}
      ${containingPacksSection(product)}
      ${shimarisuScreensSection(product)}
    </section>
  `;
  setStatus("商品詳細を表示しています。");
  window.DakeStoreMarketObserver?.trackViewItem(product);
}

async function main() {
  try {
    await loadProducts();
    await loadApps();
    setupFilters();
    renderFeaturedPacks();
    renderList();
    renderDetail();
  } catch (error) {
    console.error(error);
    setStatus("商品情報を読み込めませんでした。");
  }
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    state,
    DISCONTINUED_PRODUCTS,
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
    packsContainingProduct,
    trustChecklistBox,
    shimarisuScreensSection,
    discontinuedDetailHtml,
  };
}

if (typeof document !== "undefined") {
  main();
}
