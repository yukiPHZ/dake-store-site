const STORE_ORIGIN = "https://store.dakeapp.com";
const DEFAULT_OG_IMAGE = `${STORE_ORIGIN}/assets/images/products/SHIMARISU_v2/thumbnail.jpg`;

const DISCONTINUED_PRODUCTS = {
  SHIMARISU_Pack: {
    title: "しまりすくん 実務判断Pack（旧版 v1.0系）",
    successorId: "SHIMARISU_v2",
    successorTitle: "しまりすくん v2.0",
    note: "「しまりすくん v2.0」の正式リリースに伴い、旧版 v1.0（SHIMARISU_Pack）の開発および新規販売は終了しました。新規のご購入は後継の「しまりすくん v2.0」をご利用ください。",
  },
};

const escapeHtml = (value) =>
  String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

const escapeJsonLd = (obj) =>
  JSON.stringify(obj).replaceAll("<", "\\u003c");

const sourceFolder = (product) => {
  const source = (product && product.source_original) || "";
  const parts = source.replaceAll("\\", "/").split("/");
  const originalIndex = parts.lastIndexOf("ORIGINAL.md");
  return originalIndex > 0 ? parts[originalIndex - 1] : "";
};

const normalizeKey = (value) =>
  String(value || "")
    .toLowerCase()
    .normalize("NFKC")
    .replace(/[^a-z0-9]+/g, "");

const absoluteImageUrl = (product) => {
  const raw = product.thumbnail || product.image || "";
  if (raw.startsWith("https://") || raw.startsWith("http://")) return raw;
  if (raw.startsWith("/")) return `${STORE_ORIGIN}${raw}`;
  if (product.id) return `${STORE_ORIGIN}/assets/images/products/${encodeURIComponent(product.id)}/thumbnail.jpg`;
  return DEFAULT_OG_IMAGE;
};

const isPublicProduct = (product) =>
  Boolean(
    product &&
      product.status === "available" &&
      product.payment_status === "stripe_ready" &&
      product.stripe_payment_link,
  );

const resolveDetailUrl = (product, appsData) => {
  if (product.id === "SHIMARISU_v2" || product.type === "shimarisu_pack") {
    return "https://shimarisu.dakeapp.com/";
  }
  if (product.type !== "app") return "";
  const keys = [product.source_original, sourceFolder(product), product.id].map(normalizeKey);
  const apps = Array.isArray(appsData?.apps) ? appsData.apps : [];
  const hit = apps.find((app) =>
    [app.source_original, app.folder_name, app.app_key, app.slug].map(normalizeKey).some((k) => k && keys.includes(k)),
  );
  return hit?.detail_url || "";
};

export function renderProductPage(templateHtml, productId, productsData, appsData = { apps: [] }) {
  const items = Array.isArray(productsData?.items) ? productsData.items.filter(isPublicProduct) : [];
  const id = typeof productId === "string" ? productId.trim() : "";
  const product = id
    ? items.find((item) => item.id === id) || items.find((item) => sourceFolder(item) === id) || null
    : null;

  if (!product && id && DISCONTINUED_PRODUCTS[id]) {
    const disc = DISCONTINUED_PRODUCTS[id];
    const meta = [
      `<meta name="robots" content="noindex,follow">`,
      `<meta name="description" content="${escapeHtml(disc.note)}">`,
      `<meta property="og:type" content="website">`,
      `<meta property="og:site_name" content="DAKE Store">`,
      `<meta property="og:title" content="販売終了: ${escapeHtml(disc.title)} | DAKE Store">`,
      `<meta property="og:description" content="${escapeHtml(disc.note)}">`,
      `<meta property="og:image" content="${escapeHtml(DEFAULT_OG_IMAGE)}">`,
      `<meta name="twitter:card" content="summary_large_image">`,
    ].join("\n    ");
    const noscript = `<noscript><section class="detail-panel"><h1>${escapeHtml(disc.title)}（販売終了）</h1><p>${escapeHtml(disc.note)}</p><p><a href="/product/?id=${encodeURIComponent(disc.successorId)}">${escapeHtml(disc.successorTitle)} を見る</a></p></section></noscript>`;
    return {
      status: 200,
      html: templateHtml
        .replace(/<title>[\s\S]*?<\/title>/i, `<title>販売終了: ${escapeHtml(disc.title)} | DAKE Store</title>`)
        .replace("</head>", `    ${meta}\n  </head>`)
        .replace(
          '<article id="product-detail" class="product-detail"></article>',
          `<article id="product-detail" class="product-detail">${noscript}</article>`,
        ),
    };
  }

  if (!product) {
    const fallbackDesc = "DAKEシリーズの買い切りWindows実務アプリ・パックの販売ページです。";
    const meta = [
      `<meta name="robots" content="noindex,follow">`,
      `<meta name="description" content="${escapeHtml(fallbackDesc)}">`,
      `<meta property="og:type" content="website">`,
      `<meta property="og:site_name" content="DAKE Store">`,
      `<meta property="og:title" content="商品が見つかりません | DAKE Store">`,
      `<meta property="og:description" content="${escapeHtml(fallbackDesc)}">`,
      `<meta property="og:image" content="${escapeHtml(DEFAULT_OG_IMAGE)}">`,
      `<meta name="twitter:card" content="summary_large_image">`,
    ].join("\n    ");
    const noscript = `<noscript><section class="detail-panel"><h1>商品が見つかりませんでした</h1><p>${escapeHtml(fallbackDesc)}</p><p><a href="/">Store一覧へ戻る</a></p></section></noscript>`;
    return {
      status: 404,
      html: templateHtml
        .replace(/<title>[\s\S]*?<\/title>/i, `<title>商品が見つかりません | DAKE Store</title>`)
        .replace("</head>", `    ${meta}\n  </head>`)
        .replace(
          '<article id="product-detail" class="product-detail"></article>',
          `<article id="product-detail" class="product-detail">${noscript}</article>`,
        ),
    };
  }

  const priceNum = Number(product.price);
  const priceLabel = Number.isFinite(priceNum) ? `${priceNum.toLocaleString("ja-JP")}円` : String(product.price || "");
  const pageTitle = `${product.title}（${priceLabel}） | DAKE Store`;
  const description = String(product.catch || product.description || "DAKE Storeの買い切り実務アプリです。").replace(/\s+/g, " ").trim();
  const canonicalUrl = `${STORE_ORIGIN}/product/?id=${encodeURIComponent(product.id)}`;
  const ogImage = absoluteImageUrl(product);
  const isNotionTemplate = product.delivery_kind === "notion_template_zip" || product.type === "notion_template";
  const os = isNotionTemplate ? "Web, iOS, Android (Notion)" : product.id === "SHIMARISU_v2" ? "Windows 11" : "Windows";
  const detailUrl = resolveDetailUrl(product, appsData);
  // Apply noindex ONLY to products that already have a dedicated official intro page.
  // Store-exclusive products (e.g. DAKE_Pack_Document, DAKE_Pack_Mail) stay indexable.
  const robotsMeta = detailUrl ? [`<meta name="robots" content="noindex,follow">`] : [];

  const jsonLd = isNotionTemplate
    ? {
        "@context": "https://schema.org",
        "@type": "Product",
        name: product.title,
        category: "Notion Template",
        description,
        url: canonicalUrl,
        image: ogImage,
        offers: {
          "@type": "Offer",
          price: Number.isFinite(priceNum) ? String(priceNum) : undefined,
          priceCurrency: "JPY",
          availability: "https://schema.org/InStock",
          url: canonicalUrl,
        },
        brand: { "@type": "Brand", name: "DAKE" },
      }
    : {
        "@context": "https://schema.org",
        "@type": "SoftwareApplication",
        name: product.title,
        operatingSystem: os,
        applicationCategory: "BusinessApplication",
        description,
        url: canonicalUrl,
        image: ogImage,
        offers: {
          "@type": "Offer",
          price: Number.isFinite(priceNum) ? String(priceNum) : undefined,
          priceCurrency: "JPY",
          availability: "https://schema.org/InStock",
          url: canonicalUrl,
        },
        creator: {
          "@type": "Person",
          "@id": "https://yukihikokikuta.com/#person",
          name: "菊田 幸彦",
          url: "https://yukihikokikuta.com/",
        },
      };

  const meta = [
    ...robotsMeta,
    `<meta name="description" content="${escapeHtml(description)}">`,
    `<link rel="canonical" href="${escapeHtml(canonicalUrl)}">`,
    `<meta property="og:type" content="product">`,
    `<meta property="og:site_name" content="DAKE Store">`,
    `<meta property="og:title" content="${escapeHtml(pageTitle)}">`,
    `<meta property="og:description" content="${escapeHtml(description)}">`,
    `<meta property="og:url" content="${escapeHtml(canonicalUrl)}">`,
    `<meta property="og:image" content="${escapeHtml(ogImage)}">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    `<meta name="twitter:title" content="${escapeHtml(pageTitle)}">`,
    `<meta name="twitter:description" content="${escapeHtml(description)}">`,
    `<meta name="twitter:image" content="${escapeHtml(ogImage)}">`,
    `<script type="application/ld+json">${escapeJsonLd(jsonLd)}</script>`,
  ].join("\n    ");

  const detailAnchor = detailUrl
    ? ` <a href="${escapeHtml(detailUrl)}">詳しい使い方を見る</a>`
    : "";
  const noscript = `<noscript><section class="detail-panel"><h1>${escapeHtml(product.title)}</h1><p>${escapeHtml(description)}</p><p>税込価格：${escapeHtml(priceLabel)}（買い切り）／カテゴリ：${escapeHtml(product.category || "実務")}／対応環境：${escapeHtml(os)}</p><p>JavaScriptを有効にするとStripe購入ボタンが表示されます。${detailAnchor}</p></section></noscript>`;

  return {
    status: 200,
    html: templateHtml
      .replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(pageTitle)}</title>`)
      .replace("</head>", `    ${meta}\n  </head>`)
      .replace(
        '<article id="product-detail" class="product-detail"></article>',
        `<article id="product-detail" class="product-detail">${noscript}</article>`,
      ),
  };
}

export function renderProductPageHtml(templateHtml, productId, productsData, appsData = { apps: [] }) {
  return renderProductPage(templateHtml, productId, productsData, appsData).html;
}
