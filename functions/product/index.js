import { renderProductPage } from "../_lib/product-ssr.mjs";

export const onRequestGet = async ({ request, env }) => {
  const url = new URL(request.url);
  const productId = url.searchParams.get("id") || "";

  const fetchAsset = (path) => env.ASSETS.fetch(new Request(new URL(path, url.origin)));

  try {
    const [templateRes, productsRes, appsRes] = await Promise.all([
      fetchAsset("/product/index.html"),
      fetchAsset("/assets/data/store_products.generated.json"),
      fetchAsset("/assets/data/apps.generated.json"),
    ]);
    if (!templateRes.ok) return templateRes;
    const templateHtml = await templateRes.text();
    const productsData = productsRes.ok ? await productsRes.json() : { items: [] };
    const appsData = appsRes.ok ? await appsRes.json() : { apps: [] };
    const { html, status } = renderProductPage(templateHtml, productId, productsData, appsData);
    return new Response(html, {
      status,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": status === 404 ? "no-store" : "public, max-age=300",
      },
    });
  } catch (_error) {
    return fetchAsset("/product/index.html");
  }
};
