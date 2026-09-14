import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { pageDocumentSchema, templateManifestSchema } from "@workspace/template-system";
import {
  CreateStoreFromTemplateBody,
  UpdateStoreThemeBody,
  UpdateStorePageBody,
} from "../../../../lib/api-zod/src/generated/api.ts";
import { parseTemplateBundle } from "./templateBundle.ts";

const baseManifest = {
  schemaVersion: "1.0",
  metadata: {
    name: "قالب تجريبي",
    slug: "secure-demo",
    category: "general",
    description: "قالب آمن",
  },
  theme: {
    colors: {
      primary: "#7659dc",
      secondary: "#342565",
      background: "#ffffff",
      surface: "#f7f7fb",
      text: "#111827",
      muted: "#6b7280",
    },
    typography: { heading: "Tajawal", body: "Tajawal" },
    radius: "medium",
  },
  navigation: { links: [] },
  footer: { links: [] },
  assets: ["asset://assets/hero.webp"],
  sections: [
    {
      id: "hero-main",
      type: "hero",
      enabled: true,
      props: {
        title: "عنوان القالب",
        image: "asset://assets/hero.webp",
      },
    },
  ],
};

const fakeWebp = Buffer.concat([
  Buffer.from("RIFF", "ascii"),
  Buffer.alloc(4),
  Buffer.from("WEBP", "ascii"),
  Buffer.alloc(12),
]);

function makeZip({ manifest = baseManifest, preview = fakeWebp, assets = { "assets/hero.webp": fakeWebp } } = {}) {
  const root = mkdtempSync(join(tmpdir(), "template-bundle-"));
  const directory = join(root, "source");
  mkdirSync(directory);
  writeFileSync(join(directory, "template.json"), JSON.stringify(manifest));
  if (preview) writeFileSync(join(directory, "preview.webp"), preview);
  for (const [path, bytes] of Object.entries(assets)) {
    mkdirSync(join(directory, path, ".."), { recursive: true });
    writeFileSync(join(directory, path), bytes);
  }
  const zipPath = join(root, "bundle.zip");
  execFileSync("zip", ["-q", "-r", zipPath, "."], { cwd: directory });
  return readFileSync(zipPath);
}

test("accepts a valid, bounded template bundle", async () => {
  const parsed = await parseTemplateBundle(makeZip());
  assert.equal(parsed.manifest.metadata.slug, "secure-demo");
  assert.equal(parsed.assets.length, 2);
});

test("rejects unsafe HTML and unknown manifest keys", () => {
  assert.equal(
    templateManifestSchema.safeParse({
      ...baseManifest,
      sections: [{ ...baseManifest.sections[0], props: { title: "<script>alert(1)</script>" } }],
    }).success,
    false,
  );
  assert.equal(templateManifestSchema.safeParse({ ...baseManifest, executable: true }).success, false);
});

test("rejects executable files inside a bundle", async () => {
  await assert.rejects(
    parseTemplateBundle(makeZip({ assets: { "assets/hero.webp": fakeWebp, "assets/payload.js": Buffer.from("alert(1)") } })),
    /Unsafe bundle entry/,
  );
});

test("rejects fake images and missing required files", async () => {
  await assert.rejects(parseTemplateBundle(makeZip({ preview: Buffer.from("not-webp") })), /invalid image/i);
  await assert.rejects(parseTemplateBundle(makeZip({ preview: null })), /template\.json and preview\.webp/);
});

test("rejects asset references that are not present", async () => {
  await assert.rejects(parseTemplateBundle(makeZip({ assets: {} })), /Missing referenced asset/);
});

test("Store Builder accepts only safe store creation slugs", () => {
  assert.equal(
    CreateStoreFromTemplateBody.safeParse({
      name: "متجر تجريبي",
      slug: "demo-store",
      templateVersionId: 1,
    }).success,
    true,
  );
  assert.equal(
    CreateStoreFromTemplateBody.safeParse({
      name: "متجر تجريبي",
      slug: "Demo Store",
      templateVersionId: 1,
    }).success,
    false,
  );
});

test("Store Builder theme validation rejects arbitrary code", () => {
  assert.equal(
    UpdateStoreThemeBody.safeParse({
      colors: { primary: "#7659dc", background: "#ffffff" },
      radius: "medium",
      spacing: "comfortable",
    }).success,
    true,
  );
  assert.equal(
    UpdateStoreThemeBody.safeParse({
      colors: { primary: "red; background:url(javascript:alert(1))" },
      customCss: "<script>alert(1)</script>",
    }).success,
    false,
  );
});

test("Store Builder page updates reject unsafe slugs and unknown fields", () => {
  assert.equal(
    UpdateStorePageBody.safeParse({ title: "About", slug: "about", position: 1 }).success,
    true,
  );
  assert.equal(
    UpdateStorePageBody.safeParse({ title: "About", slug: "../admin", customHtml: "<b>bad</b>" }).success,
    false,
  );
});

test("Page documents preserve safe section structure and reject unsafe edits", () => {
  const document = {
    schemaVersion: "1.0",
    sections: baseManifest.sections,
  };
  assert.equal(pageDocumentSchema.safeParse(document).success, true);
  assert.equal(
    pageDocumentSchema.safeParse({
      ...document,
      sections: [
        ...document.sections,
        { ...document.sections[0], props: { ...document.sections[0].props, title: "<script>alert(1)</script>" } },
      ],
    }).success,
    false,
  );
  assert.equal(
    pageDocumentSchema.safeParse({
      ...document,
      sections: [{ ...document.sections[0], id: "hero-main", props: { ...document.sections[0].props, image: "asset://missing.webp" } }, { ...document.sections[0] }],
    }).success,
    false,
  );
});

test("MobileParts-style commerce fields stay structured and validated", () => {
  const manifest = {
    ...baseManifest,
    sections: [
      {
        id: "navigation-main",
        type: "navigation",
        props: {
          logo: "MobileParts Store",
          announcement: "شحن سريع إلى 48 ولاية",
          searchPlaceholder: "ابحث عن قطعة",
          showSearch: true,
          showAccount: true,
          showCart: true,
          links: [{ label: "المنتجات", href: "#products" }],
        },
      },
      {
        id: "product-main",
        type: "product",
        props: {
          title: "شاشة هاتف",
          image: "asset://assets/hero.webp",
          priceLabel: "18,500 دج",
          oldPriceLabel: "21,000 دج",
          badge: "الأكثر مبيعاً",
          rating: 4.8,
          stockLabel: "متوفر",
          categoryLabel: "شاشات",
          buttonLabel: "أضف للسلة",
        },
      },
      {
        id: "categories-main",
        type: "features",
        props: {
          variant: "categories",
          title: "تسوق حسب الفئة",
          items: [{ title: "الشاشات", description: "124 منتج", image: "asset://assets/hero.webp" }],
        },
      },
    ],
  };
  assert.equal(templateManifestSchema.safeParse(manifest).success, true);
  assert.equal(
    templateManifestSchema.safeParse({
      ...manifest,
      sections: [{ ...manifest.sections[1], props: { ...manifest.sections[1].props, rating: 6 } }],
    }).success,
    false,
  );
});