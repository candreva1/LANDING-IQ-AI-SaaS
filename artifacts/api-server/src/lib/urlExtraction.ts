import dns from "node:dns/promises";
import net from "node:net";

const MAX_HTML_BYTES = 1_500_000;
const REQUEST_TIMEOUT_MS = 10_000;
const MAX_REDIRECTS = 3;

export class ProductExtractionError extends Error {
  constructor(public readonly code: "EXTRACTION_UNAVAILABLE" | "UNSAFE_URL" | "RESPONSE_TOO_LARGE", message: string) {
    super(message);
  }
}

function isPrivateAddress(address: string): boolean {
  if (net.isIPv4(address)) {
    const [a, b] = address.split(".").map(Number);
    return a === 0 || a === 10 || a === 127 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || a >= 224;
  }
  if (net.isIPv6(address)) {
    const normalized = address.toLowerCase();
    return normalized === "::1" || normalized === "::" || normalized.startsWith("fc") || normalized.startsWith("fd") || normalized.startsWith("fe8") || normalized.startsWith("fe9") || normalized.startsWith("fea") || normalized.startsWith("feb");
  }
  return true;
}

async function assertSafeUrl(raw: string): Promise<URL> {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new ProductExtractionError("UNSAFE_URL", "الرابط غير صالح.");
  }
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || !url.hostname) {
    throw new ProductExtractionError("UNSAFE_URL", "يسمح فقط بروابط HTTP وHTTPS العامة.");
  }
  const hostname = url.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (hostname === "localhost" || hostname.endsWith(".localhost") || isPrivateAddress(hostname)) {
    throw new ProductExtractionError("UNSAFE_URL", "لا يمكن الوصول إلى عناوين داخلية.");
  }
  try {
    const addresses = net.isIP(hostname) ? [hostname] : (await dns.lookup(hostname, { all: true })).map((item) => item.address);
    if (!addresses.length || addresses.some(isPrivateAddress)) {
      throw new ProductExtractionError("UNSAFE_URL", "الرابط يشير إلى شبكة داخلية.");
    }
  } catch (error) {
    if (error instanceof ProductExtractionError) throw error;
    throw new ProductExtractionError("EXTRACTION_UNAVAILABLE", "تعذر التحقق من نطاق الرابط.");
  }
  return url;
}

function firstMeta(html: string, property: string): string | null {
  const pattern = new RegExp(`<meta[^>]+(?:property|name)=["']${property}["'][^>]+content=["']([^"']*)["'][^>]*>`, "i");
  const reverse = new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]+(?:property|name)=["']${property}["'][^>]*>`, "i");
  return (html.match(pattern)?.[1] ?? html.match(reverse)?.[1] ?? null)?.trim() || null;
}

function stripMarkup(value: string | null): string | null {
  return value ? value.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().slice(0, 5000) || null : null;
}

export async function extractPublicProductUrl(sourceUrl: string) {
  let current = await assertSafeUrl(sourceUrl);
  let response: Response | null = null;
  for (let redirect = 0; redirect <= MAX_REDIRECTS; redirect += 1) {
    response = await fetch(current, {
      method: "GET",
      redirect: "manual",
      headers: { Accept: "text/html,application/xhtml+xml" },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (![301, 302, 303, 307, 308].includes(response.status)) break;
    const location = response.headers.get("location");
    if (!location || redirect === MAX_REDIRECTS) throw new ProductExtractionError("EXTRACTION_UNAVAILABLE", "الرابط يعيد توجيهات كثيرة.");
    current = await assertSafeUrl(new URL(location, current).toString());
  }
  if (!response || !response.ok) throw new ProductExtractionError("EXTRACTION_UNAVAILABLE", "تعذر استخراج معلومات المنتج من هذا الرابط.");
  const type = response.headers.get("content-type")?.toLowerCase() ?? "";
  if (!type.includes("text/html") && !type.includes("application/xhtml+xml")) throw new ProductExtractionError("EXTRACTION_UNAVAILABLE", "الرابط لا يحتوي على صفحة منتج عامة.");
  const length = Number(response.headers.get("content-length") ?? 0);
  if (length > MAX_HTML_BYTES) throw new ProductExtractionError("RESPONSE_TOO_LARGE", "صفحة المنتج كبيرة جداً.");
  const reader = response.body?.getReader();
  if (!reader) throw new ProductExtractionError("EXTRACTION_UNAVAILABLE", "تعذر قراءة صفحة المنتج.");
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const chunk = await reader.read();
    if (chunk.done) break;
    total += chunk.value.byteLength;
    if (total > MAX_HTML_BYTES) {
      await reader.cancel();
      throw new ProductExtractionError("RESPONSE_TOO_LARGE", "صفحة المنتج كبيرة جداً.");
    }
    chunks.push(chunk.value);
  }
  const html = new TextDecoder().decode(Buffer.concat(chunks.map((chunk) => Buffer.from(chunk))));
  const jsonLd = [...html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)]
    .map((match) => {
      try { return JSON.parse(match[1]); } catch { return null; }
    })
    .flatMap((value) => Array.isArray(value) ? value : [value])
    .find((value) => value && (value["@type"] === "Product" || value?.["@type"]?.includes?.("Product")));
  const price = Number(jsonLd?.offers?.price ?? jsonLd?.price);
  const images = [jsonLd?.image, firstMeta(html, "og:image")].flatMap((value) => Array.isArray(value) ? value : [value]).filter((value): value is string => typeof value === "string" && /^https?:\/\//i.test(value)).slice(0, 8);
  return {
    sourceUrl,
    name: stripMarkup(jsonLd?.name ?? firstMeta(html, "og:title") ?? html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? null),
    description: stripMarkup(jsonLd?.description ?? firstMeta(html, "og:description")),
    price: Number.isFinite(price) && price >= 0 ? price : null,
    currency: typeof jsonLd?.offers?.priceCurrency === "string" ? jsonLd.offers.priceCurrency : null,
    images,
    metadata: { finalUrl: current.toString() },
    extractionStatus: "success" as const,
  };
}