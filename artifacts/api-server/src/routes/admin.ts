import { Readable } from "node:stream";
import { and, count, desc, eq, max } from "drizzle-orm";
import { Router, type IRouter } from "express";
import {
  CreateAdminTemplateBody,
  CreateAdminTemplateResponse,
  CreateAdminTemplateVersionBody,
  CreateAdminTemplateVersionParams,
  CreateAdminTemplateVersionResponse,
  DeleteAdminTemplateParams,
  GetAdminAuthStatusResponse,
  GetAdminTemplateParams,
  GetAdminTemplateResponse,
  ListAdminTemplatesResponse,
  PreviewAdminTemplateVersionParams,
  PreviewAdminTemplateVersionResponse,
  PublishAdminTemplateVersionParams,
  PublishAdminTemplateVersionResponse,
  RequestTemplateUploadUrlBody,
  RequestTemplateUploadUrlResponse,
  UnpublishAdminTemplateVersionParams,
  UnpublishAdminTemplateVersionResponse,
  UpdateAdminTemplateBody,
  UpdateAdminTemplateParams,
  UpdateAdminTemplateResponse,
  ValidateAdminTemplateVersionParams,
  ValidateAdminTemplateVersionResponse,
} from "@workspace/api-zod";
import {
  db,
  templateAssetsTable,
  templatesTable,
  templateVersionsTable,
} from "@workspace/db";
import { templateManifestSchema } from "@workspace/template-system";
import {
  getCurrentUser,
  requireAuth,
  requireRole,
  requireUser,
} from "../middlewares/requireAuth";
import { parseTemplateBundle, persistBundleAssets } from "../lib/templateBundle";
import {
  createTemplateBundleUpload,
  deleteStoredObject,
  readStoredObject,
  streamStoredObject,
} from "../lib/templateStorage";

const router: IRouter = Router();
const MAX_BUNDLE_BYTES = 25 * 1024 * 1024;

router.use("/admin", requireAuth, requireUser, requireRole("ADMIN"));

function assetPath(objectKey: string): string {
  const marker = objectKey.indexOf("/preview.webp");
  if (marker >= 0) return "preview.webp";
  const assets = objectKey.indexOf("/assets/");
  return assets >= 0 ? objectKey.slice(assets + 1) : objectKey.split("/").pop() ?? "asset";
}

function assetResponse(asset: typeof templateAssetsTable.$inferSelect) {
  return {
    id: asset.id,
    path: assetPath(asset.objectKey),
    fileName: asset.fileName,
    mimeType: asset.mimeType,
    sizeBytes: asset.sizeBytes,
    assetType: asset.assetType,
    url: `/api/admin/template-assets/${asset.id}`,
  };
}

async function versionResponse(version: typeof templateVersionsTable.$inferSelect) {
  const assets = await db
    .select()
    .from(templateAssetsTable)
    .where(eq(templateAssetsTable.templateVersionId, version.id));
  return {
    ...version,
    manifest: templateManifestSchema.parse(version.manifest),
    assets: assets.map(assetResponse),
  };
}

async function templateSummary(template: typeof templatesTable.$inferSelect) {
  const [stats] = await db
    .select({ versionsCount: count(), latestVersion: max(templateVersionsTable.version) })
    .from(templateVersionsTable)
    .where(eq(templateVersionsTable.templateId, template.id));
  return {
    ...template,
    versionsCount: Number(stats?.versionsCount ?? 0),
    latestVersion: stats?.latestVersion ?? null,
  };
}

async function getTemplateDetail(id: number) {
  const [template] = await db.select().from(templatesTable).where(eq(templatesTable.id, id));
  if (!template) return null;
  const versions = await db
    .select()
    .from(templateVersionsTable)
    .where(eq(templateVersionsTable.templateId, id))
    .orderBy(desc(templateVersionsTable.version));
  return {
    ...(await templateSummary(template)),
    versions: await Promise.all(versions.map(versionResponse)),
  };
}

async function loadBundle(objectPath: string) {
  const bytes = await readStoredObject(objectPath, MAX_BUNDLE_BYTES);
  return parseTemplateBundle(bytes);
}

async function createVersion(templateId: number, objectPath: string, adminId: number) {
  const bundle = await loadBundle(objectPath);
  const [next] = await db
    .select({ latest: max(templateVersionsTable.version) })
    .from(templateVersionsTable)
    .where(eq(templateVersionsTable.templateId, templateId));
  const stored = await persistBundleAssets(bundle);
  try {
    return await db.transaction(async (tx) => {
      const [version] = await tx
        .insert(templateVersionsTable)
        .values({
          templateId,
          version: Number(next?.latest ?? 0) + 1,
          schemaVersion: bundle.manifest.schemaVersion,
          manifest: bundle.manifest,
          createdByAdminId: adminId,
        })
        .returning();
      const assets = await tx
        .insert(templateAssetsTable)
        .values(
          stored.map((asset) => ({
            templateVersionId: version.id,
            objectKey: asset.objectPath,
            fileName: asset.fileName,
            mimeType: asset.mimeType,
            sizeBytes: asset.sizeBytes,
            checksum: asset.checksum,
            assetType: asset.assetType,
          })),
        )
        .returning();
      return { ...version, manifest: bundle.manifest, assets: assets.map(assetResponse) };
    });
  } catch (error) {
    await Promise.all(stored.map((asset) => deleteStoredObject(asset.objectPath)));
    throw error;
  }
}

router.get("/admin/auth-status", (_req, res): void => {
  const user = getCurrentUser(res);
  res.json(GetAdminAuthStatusResponse.parse({ userId: user.id, role: user.role, authorized: true }));
});

router.post("/admin/template-uploads/request-url", async (req, res): Promise<void> => {
  const parsed = RequestTemplateUploadUrlBody.safeParse(req.body);
  if (!parsed.success || !parsed.data.name.toLowerCase().endsWith(".zip")) {
    res.status(400).json({ error: "Only ZIP template bundles up to 25 MB are accepted" });
    return;
  }
  res.json(RequestTemplateUploadUrlResponse.parse(await createTemplateBundleUpload()));
});

router.get("/admin/templates", async (_req, res): Promise<void> => {
  const templates = await db.select().from(templatesTable).orderBy(desc(templatesTable.createdAt));
  res.json(ListAdminTemplatesResponse.parse(await Promise.all(templates.map(templateSummary))));
});

router.post("/admin/templates", async (req, res): Promise<void> => {
  const body = CreateAdminTemplateBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.issues.map((issue) => issue.message).join(", ") });
    return;
  }
  try {
    const bundle = await loadBundle(body.data.objectPath);
    const existing = await db.select({ id: templatesTable.id }).from(templatesTable).where(eq(templatesTable.slug, bundle.manifest.metadata.slug));
    if (existing[0]) {
      res.status(409).json({ error: "A template with this slug already exists" });
      return;
    }
    const admin = getCurrentUser(res);
    const [template] = await db.insert(templatesTable).values({
      slug: bundle.manifest.metadata.slug,
      name: bundle.manifest.metadata.name,
      category: bundle.manifest.metadata.category,
      description: bundle.manifest.metadata.description,
      createdByAdminId: admin.id,
    }).returning();
    try {
      await createVersion(template.id, body.data.objectPath, admin.id);
    } catch (error) {
      await db.delete(templatesTable).where(eq(templatesTable.id, template.id));
      throw error;
    }
    res.status(201).json(CreateAdminTemplateResponse.parse(await getTemplateDetail(template.id)));
  } catch (error) {
    req.log.warn({ err: error }, "Rejected template bundle");
    res.status(400).json({ error: error instanceof Error ? error.message : "Invalid template bundle" });
  }
});

router.get("/admin/templates/:id", async (req, res): Promise<void> => {
  const params = GetAdminTemplateParams.safeParse(req.params);
  if (!params.success) return void res.status(400).json({ error: "Invalid template id" });
  const detail = await getTemplateDetail(params.data.id);
  if (!detail) return void res.status(404).json({ error: "Template not found" });
  res.json(GetAdminTemplateResponse.parse(detail));
});

router.patch("/admin/templates/:id", async (req, res): Promise<void> => {
  const params = UpdateAdminTemplateParams.safeParse(req.params);
  const body = UpdateAdminTemplateBody.safeParse(req.body);
  if (!params.success || !body.success) return void res.status(400).json({ error: "Invalid template metadata" });
  const [updated] = await db.update(templatesTable).set({ ...body.data, updatedAt: new Date() }).where(eq(templatesTable.id, params.data.id)).returning();
  if (!updated) return void res.status(404).json({ error: "Template not found" });
  res.json(UpdateAdminTemplateResponse.parse(await templateSummary(updated)));
});

router.delete("/admin/templates/:id", async (req, res): Promise<void> => {
  const params = DeleteAdminTemplateParams.safeParse(req.params);
  if (!params.success) return void res.status(400).json({ error: "Invalid template id" });
  const published = await db.select({ id: templateVersionsTable.id }).from(templateVersionsTable).where(and(eq(templateVersionsTable.templateId, params.data.id), eq(templateVersionsTable.status, "published")));
  if (published[0]) return void res.status(409).json({ error: "Published templates must be archived instead" });
  const assets = await db.select({ objectKey: templateAssetsTable.objectKey }).from(templateAssetsTable).innerJoin(templateVersionsTable, eq(templateAssetsTable.templateVersionId, templateVersionsTable.id)).where(eq(templateVersionsTable.templateId, params.data.id));
  const deleted = await db.delete(templatesTable).where(eq(templatesTable.id, params.data.id)).returning({ id: templatesTable.id });
  if (!deleted[0]) return void res.status(404).json({ error: "Template not found" });
  await Promise.all(assets.map((asset) => deleteStoredObject(asset.objectKey)));
  res.sendStatus(204);
});

router.post("/admin/templates/:id/versions", async (req, res): Promise<void> => {
  const params = CreateAdminTemplateVersionParams.safeParse(req.params);
  const body = CreateAdminTemplateVersionBody.safeParse(req.body);
  if (!params.success || !body.success) return void res.status(400).json({ error: "Invalid version request" });
  const [template] = await db.select().from(templatesTable).where(eq(templatesTable.id, params.data.id));
  if (!template) return void res.status(404).json({ error: "Template not found" });
  try {
    const version = await createVersion(template.id, body.data.objectPath, getCurrentUser(res).id);
    res.status(201).json(CreateAdminTemplateVersionResponse.parse(version));
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Invalid template bundle" });
  }
});

router.post("/admin/template-versions/:id/validate", async (req, res): Promise<void> => {
  const params = ValidateAdminTemplateVersionParams.safeParse(req.params);
  if (!params.success) return void res.status(400).json({ error: "Invalid version id" });
  const [version] = await db.select().from(templateVersionsTable).where(eq(templateVersionsTable.id, params.data.id));
  if (!version) return void res.status(404).json({ error: "Version not found" });
  const result = templateManifestSchema.safeParse(version.manifest);
  res.json(ValidateAdminTemplateVersionResponse.parse({ valid: result.success, errors: result.success ? [] : result.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`) }));
});

router.post("/admin/template-versions/:id/publish", async (req, res): Promise<void> => {
  const params = PublishAdminTemplateVersionParams.safeParse(req.params);
  if (!params.success) return void res.status(400).json({ error: "Invalid version id" });
  const [current] = await db.select().from(templateVersionsTable).where(eq(templateVersionsTable.id, params.data.id));
  if (!current) return void res.status(404).json({ error: "Version not found" });
  const valid = templateManifestSchema.safeParse(current.manifest);
  if (!valid.success) return void res.status(409).json({ error: "Invalid template version cannot be published" });
  const [updated] = await db.update(templateVersionsTable).set({ status: "published", publishedAt: current.publishedAt ?? new Date() }).where(eq(templateVersionsTable.id, current.id)).returning();
  await db.update(templatesTable).set({ status: "published", updatedAt: new Date() }).where(eq(templatesTable.id, current.templateId));
  res.json(PublishAdminTemplateVersionResponse.parse(await versionResponse(updated)));
});

router.post("/admin/template-versions/:id/unpublish", async (req, res): Promise<void> => {
  const params = UnpublishAdminTemplateVersionParams.safeParse(req.params);
  if (!params.success) return void res.status(400).json({ error: "Invalid version id" });
  const [updated] = await db.update(templateVersionsTable).set({ status: "archived" }).where(and(eq(templateVersionsTable.id, params.data.id), eq(templateVersionsTable.status, "published"))).returning();
  if (!updated) return void res.status(404).json({ error: "Published version not found" });
  const other = await db.select({ id: templateVersionsTable.id }).from(templateVersionsTable).where(and(eq(templateVersionsTable.templateId, updated.templateId), eq(templateVersionsTable.status, "published"))).limit(1);
  if (!other[0]) await db.update(templatesTable).set({ status: "draft", updatedAt: new Date() }).where(eq(templatesTable.id, updated.templateId));
  res.json(UnpublishAdminTemplateVersionResponse.parse(await versionResponse(updated)));
});

router.get("/admin/template-versions/:id/preview", async (req, res): Promise<void> => {
  const params = PreviewAdminTemplateVersionParams.safeParse(req.params);
  if (!params.success) return void res.status(400).json({ error: "Invalid version id" });
  const [version] = await db.select().from(templateVersionsTable).where(eq(templateVersionsTable.id, params.data.id));
  if (!version) return void res.status(404).json({ error: "Version not found" });
  const serialized = await versionResponse(version);
  res.json(PreviewAdminTemplateVersionResponse.parse({ manifest: serialized.manifest, assets: serialized.assets }));
});

router.get("/admin/template-assets/:id", async (req, res): Promise<void> => {
  const id = Number(Array.isArray(req.params.id) ? req.params.id[0] : req.params.id);
  if (!Number.isInteger(id) || id < 1) return void res.status(400).json({ error: "Invalid asset id" });
  const [asset] = await db.select().from(templateAssetsTable).where(eq(templateAssetsTable.id, id));
  if (!asset) return void res.status(404).json({ error: "Asset not found" });
  const stored = await streamStoredObject(asset.objectKey);
  res.setHeader("Content-Type", stored.contentType);
  res.setHeader("Cache-Control", "private, max-age=3600");
  Readable.from(stored.file.createReadStream()).pipe(res);
});

export default router;