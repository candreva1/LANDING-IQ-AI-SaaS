import { z } from "zod/v4";

const safeText = z.string().max(4000).refine((value) => !/<\s*\/?\s*(script|iframe|object|embed|style|link|meta)\b/i.test(value) && !/javascript:/i.test(value));
export const generatedContentSchema = z.object({
  pageTitle: safeText.min(1).max(200),
  headline: safeText.min(1).max(300),
  subtitle: safeText.max(1000),
  description: safeText.max(2000),
  benefits: z.array(z.object({ title: safeText.min(1).max(200), description: safeText.max(1000) }).strict()).min(1).max(8),
  features: z.array(z.object({ title: safeText.min(1).max(200), description: safeText.max(1000) }).strict()).max(8),
  faq: z.array(z.object({ question: safeText.min(1).max(300), answer: safeText.min(1).max(2000) }).strict()).max(8),
  ctaText: safeText.min(1).max(100),
}).strict();
export type GeneratedContent = z.infer<typeof generatedContentSchema>;

export class AiProviderError extends Error {
  constructor(public readonly code: "AI_PROVIDER_UNAVAILABLE" | "AI_INVALID_OUTPUT" | "AI_TIMEOUT", message: string) {
    super(message);
  }
}

function providerConfig() {
  const baseUrl = process.env.AI_INTEGRATIONS_OPENAI_BASE_URL ?? process.env.OPENAI_BASE_URL ?? "https://api.openai.com/v1";
  const apiKey = process.env.AI_INTEGRATIONS_OPENAI_API_KEY ?? process.env.OPENAI_API_KEY;
  if (!baseUrl || !apiKey) throw new AiProviderError("AI_PROVIDER_UNAVAILABLE", "خدمة الذكاء الاصطناعي غير مهيأة حالياً.");
  return { baseUrl: baseUrl.replace(/\/+$/, ""), apiKey };
}

export async function generateLandingContent(input: {
  name: string;
  description?: string | null;
  price: number;
  currency: string;
  category?: string | null;
  benefits?: string[];
  language: string;
  tone: string;
  targetAudience: string;
  ctaStyle: string;
}) {
  const { baseUrl, apiKey } = providerConfig();
  const prompt = [
    "Generate JSON only for a professional Arabic RTL ecommerce landing page.",
    "Never invent specifications, testimonials, guarantees, awards, statistics, certifications, or a price.",
    "Use only the supplied product facts. Persuasive wording is allowed without factual claims.",
    JSON.stringify(input),
    "Required JSON keys: pageTitle, headline, subtitle, description, benefits[{title,description}], features[{title,description}], faq[{question,answer}], ctaText.",
    "The page language must follow the requested language; default is Arabic.",
  ].join("\n");
  let response: Response;
  try {
    response = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL ?? "gpt-4o-mini",
        max_completion_tokens: 3000,
        response_format: { type: "json_object" },
        messages: [{ role: "system", content: "You return strict JSON and never executable content." }, { role: "user", content: prompt }],
      }),
      signal: AbortSignal.timeout(30_000),
    });
  } catch (error) {
    throw new AiProviderError(error instanceof DOMException && error.name === "TimeoutError" ? "AI_TIMEOUT" : "AI_PROVIDER_UNAVAILABLE", "تعذر الاتصال بخدمة الذكاء الاصطناعي.");
  }
  const body = await response.json().catch(() => null) as {
    choices?: Array<{ message?: { content?: string } }>;
    error?: { code?: string; type?: string; message?: string };
  } | null;
  if (!response.ok) {
    const providerCode = body?.error?.code ?? body?.error?.type ?? `HTTP_${response.status}`;
    throw new AiProviderError("AI_PROVIDER_UNAVAILABLE", `خدمة الذكاء الاصطناعي غير متاحة حالياً (${providerCode}).`);
  }
  const raw = body?.choices?.[0]?.message?.content;
  if (!raw) throw new AiProviderError("AI_INVALID_OUTPUT", "أعاد الذكاء الاصطناعي نتيجة فارغة.");
  try {
    return generatedContentSchema.parse(JSON.parse(raw));
  } catch {
    throw new AiProviderError("AI_INVALID_OUTPUT", "تعذر التحقق من محتوى الذكاء الاصطناعي.");
  }
}