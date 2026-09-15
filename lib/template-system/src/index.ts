import { z } from "zod/v4";

const safeText = z
  .string()
  .max(4000)
  .refine(
    (value) => !/<\s*\/?\s*(script|iframe|object|embed|style|link|meta)\b/i.test(value),
    "Executable or unsafe HTML is not allowed",
  );

const assetReference = z
  .string()
  .regex(/^(?:asset:\/\/(preview\.webp|assets\/[a-zA-Z0-9][a-zA-Z0-9._/-]*)|media:\/\/[1-9][0-9]*)$/);

const linkSchema = z
  .object({
    label: safeText.min(1).max(100),
    href: z.string().max(500).refine((value) => value.startsWith("#") || value.startsWith("/")),
  })
  .strict();

const itemSchema = z
  .object({
    title: safeText.min(1).max(200),
    description: safeText.max(1000).optional(),
    image: assetReference.optional(),
  })
  .strict();

const baseSection = {
  id: z.string().regex(/^[a-z][a-z0-9-]{0,63}$/),
  enabled: z.boolean().default(true),
  bindings: z.record(z.string(), safeText.max(200)).optional(),
};

export const templateSectionSchema = z.discriminatedUnion("type", [
  z.object({ ...baseSection, type: z.literal("navigation"), props: z.object({
    logo: safeText.max(100).optional(),
    announcement: safeText.max(200).optional(),
    searchPlaceholder: safeText.max(100).optional(),
    showSearch: z.boolean().optional(),
    showAccount: z.boolean().optional(),
    showCart: z.boolean().optional(),
    links: z.array(linkSchema).max(10).default([]),
  }).strict() }).strict(),
  z.object({ ...baseSection, type: z.literal("hero"), props: z.object({ eyebrow: safeText.max(120).optional(), title: safeText.min(1).max(300), subtitle: safeText.max(1000).optional(), image: assetReference.optional(), ctaLabel: safeText.max(100).optional(), ctaHref: z.string().max(500).refine((value) => value.startsWith("#") || value.startsWith("/")).optional() }).strict() }).strict(),
  z.object({ ...baseSection, type: z.literal("product"), props: z.object({
    title: safeText.max(300).optional(),
    description: safeText.max(2000).optional(),
    image: assetReference.optional(),
    imageAlt: safeText.max(200).optional(),
    priceLabel: safeText.max(100).optional(),
    oldPriceLabel: safeText.max(100).optional(),
    badge: safeText.max(60).optional(),
    rating: z.number().min(0).max(5).optional(),
    stockLabel: safeText.max(100).optional(),
    categoryLabel: safeText.max(100).optional(),
    buttonLabel: safeText.max(100).optional(),
  }).strict() }).strict(),
  z.object({ ...baseSection, type: z.literal("benefits"), props: z.object({ title: safeText.max(300).optional(), items: z.array(itemSchema).min(1).max(12) }).strict() }).strict(),
  z.object({ ...baseSection, type: z.literal("features"), props: z.object({ title: safeText.max(300).optional(), variant: z.enum(["default", "categories", "brands"]).optional(), items: z.array(itemSchema).min(1).max(12) }).strict() }).strict(),
  z.object({ ...baseSection, type: z.literal("gallery"), props: z.object({ title: safeText.max(300).optional(), images: z.array(assetReference).min(1).max(12) }).strict() }).strict(),
  z.object({ ...baseSection, type: z.literal("testimonials"), props: z.object({ title: safeText.max(300).optional(), items: z.array(z.object({ quote: safeText.min(1).max(1000), name: safeText.min(1).max(100) }).strict()).min(1).max(12) }).strict() }).strict(),
  z.object({ ...baseSection, type: z.literal("faq"), props: z.object({ title: safeText.max(300).optional(), items: z.array(z.object({ question: safeText.min(1).max(300), answer: safeText.min(1).max(2000) }).strict()).min(1).max(20) }).strict() }).strict(),
  z.object({ ...baseSection, type: z.literal("cta"), props: z.object({ title: safeText.min(1).max(300), subtitle: safeText.max(1000).optional(), buttonLabel: safeText.max(100).optional(), buttonHref: z.string().max(500).refine((value) => value.startsWith("#") || value.startsWith("/")).optional() }).strict() }).strict(),
  z.object({ ...baseSection, type: z.literal("order-form"), props: z.object({ title: safeText.max(300).optional(), buttonLabel: safeText.max(100).optional() }).strict() }).strict(),
  z.object({ ...baseSection, type: z.literal("footer"), props: z.object({ brand: safeText.max(100).optional(), description: safeText.max(500).optional(), links: z.array(linkSchema).max(10).default([]) }).strict() }).strict(),
]);

export const templateManifestSchema = z
  .object({
    schemaVersion: z.literal("1.0"),
    metadata: z
      .object({
        name: safeText.min(1).max(150),
        slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(100),
        category: safeText.min(1).max(100),
        description: safeText.max(1000).optional(),
      })
      .strict(),
    theme: z
      .object({
        colors: z
          .object({
            primary: z.string().regex(/^#[0-9a-fA-F]{6}$/),
            secondary: z.string().regex(/^#[0-9a-fA-F]{6}$/),
            background: z.string().regex(/^#[0-9a-fA-F]{6}$/),
            surface: z.string().regex(/^#[0-9a-fA-F]{6}$/),
            text: z.string().regex(/^#[0-9a-fA-F]{6}$/),
            muted: z.string().regex(/^#[0-9a-fA-F]{6}$/),
          })
          .strict(),
        typography: z
          .object({
            heading: z.enum(["Tajawal", "Cairo", "Arial", "sans-serif"]),
            body: z.enum(["Tajawal", "Cairo", "Arial", "sans-serif"]),
          })
          .strict(),
        radius: z.enum(["none", "small", "medium", "large"]),
      })
      .strict(),
    navigation: z.object({ links: z.array(linkSchema).max(10).default([]) }).strict(),
    footer: z.object({ brand: safeText.max(100).optional(), description: safeText.max(500).optional(), links: z.array(linkSchema).max(10).default([]) }).strict(),
    assets: z.array(assetReference).max(100).default([]),
    sections: z.array(templateSectionSchema).min(1).max(40),
  })
  .strict()
  .superRefine((manifest, ctx) => {
    const ids = new Set<string>();
    for (const [index, section] of manifest.sections.entries()) {
      if (ids.has(section.id)) {
        ctx.addIssue({ code: "custom", path: ["sections", index, "id"], message: "Section id must be unique" });
      }
      ids.add(section.id);
    }
  });

export type TemplateManifest = z.infer<typeof templateManifestSchema>;
export type TemplateSection = z.infer<typeof templateSectionSchema>;

export const pageDocumentSchema = z
  .object({
    schemaVersion: z.literal("1.0"),
    sections: z.array(templateSectionSchema).min(1).max(40),
  })
  .strict()
  .superRefine((document, ctx) => {
    const ids = new Set<string>();
    for (const [index, section] of document.sections.entries()) {
      if (ids.has(section.id)) {
        ctx.addIssue({ code: "custom", path: ["sections", index, "id"], message: "Section id must be unique" });
      }
      ids.add(section.id);
    }
  });

export type PageDocument = z.infer<typeof pageDocumentSchema>;

export function collectAssetReferences(manifest: TemplateManifest): string[] {
  const references = new Set(manifest.assets);
  const visit = (value: unknown): void => {
    if (typeof value === "string" && value.startsWith("asset://")) references.add(value);
    else if (Array.isArray(value)) value.forEach(visit);
    else if (value && typeof value === "object") Object.values(value).forEach(visit);
  };
  visit(manifest.sections);
  return [...references];
}