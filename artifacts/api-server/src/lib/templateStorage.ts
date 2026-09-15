import { randomUUID } from "node:crypto";
import { File, Storage } from "@google-cloud/storage";

const SIDECAR = "http://127.0.0.1:1106";

const storage = new Storage({
  credentials: {
    audience: "replit",
    subject_token_type: "access_token",
    token_url: `${SIDECAR}/token`,
    type: "external_account",
    credential_source: {
      url: `${SIDECAR}/credential`,
      format: { type: "json", subject_token_field_name: "access_token" },
    },
    universe_domain: "googleapis.com",
  },
  projectId: "",
});

function privateDir(): string {
  const value = process.env.PRIVATE_OBJECT_DIR;
  if (!value) throw new Error("PRIVATE_OBJECT_DIR is not configured");
  return value.replace(/\/+$/, "");
}

function parseStoragePath(value: string): { bucket: string; object: string } {
  const parts = value.replace(/^\/+/, "").split("/");
  if (parts.length < 2) throw new Error("Invalid storage path");
  return { bucket: parts[0], object: parts.slice(1).join("/") };
}

function fileForObjectPath(objectPath: string): File {
  if (!objectPath.startsWith("/objects/")) throw new Error("Invalid object path");
  const relative = objectPath.slice("/objects/".length);
  const target = parseStoragePath(`${privateDir()}/${relative}`);
  return storage.bucket(target.bucket).file(target.object);
}

async function signUpload(file: File): Promise<string> {
  const response = await fetch(`${SIDECAR}/object-storage/signed-object-url`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      bucket_name: file.bucket.name,
      object_name: file.name,
      method: "PUT",
      expires_at: new Date(Date.now() + 15 * 60_000).toISOString(),
    }),
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) throw new Error("Unable to create upload URL");
  const body = (await response.json()) as { signed_url: string };
  return body.signed_url;
}

export async function createTemplateBundleUpload(): Promise<{ uploadURL: string; objectPath: string }> {
  const objectPath = `/objects/uploads/${randomUUID()}`;
  return { uploadURL: await signUpload(fileForObjectPath(objectPath)), objectPath };
}

export async function createProductImageUpload(): Promise<{ uploadURL: string; objectPath: string }> {
  const objectPath = `/objects/uploads/${randomUUID()}`;
  return { uploadURL: await signUpload(fileForObjectPath(objectPath)), objectPath };
}

export async function readStoredObject(objectPath: string, maxBytes: number): Promise<Buffer> {
  const file = fileForObjectPath(objectPath);
  const [metadata] = await file.getMetadata();
  const size = Number(metadata.size ?? 0);
  if (!Number.isFinite(size) || size < 1 || size > maxBytes) throw new Error("Uploaded file size is invalid");
  const [buffer] = await file.download();
  if (buffer.length > maxBytes) throw new Error("Uploaded file is too large");
  return buffer;
}

export async function saveTemplateAsset(
  namespace: string,
  path: string,
  bytes: Buffer,
  contentType: string,
): Promise<string> {
  const objectPath = `/objects/templates/${namespace}/${path}`;
  await fileForObjectPath(objectPath).save(bytes, {
    resumable: false,
    metadata: { contentType, cacheControl: "private, max-age=3600" },
  });
  return objectPath;
}

export async function streamStoredObject(objectPath: string): Promise<{ file: File; contentType: string }> {
  const file = fileForObjectPath(objectPath);
  const [metadata] = await file.getMetadata();
  return { file, contentType: String(metadata.contentType ?? "application/octet-stream") };
}

export async function deleteStoredObject(objectPath: string): Promise<void> {
  await fileForObjectPath(objectPath).delete({ ignoreNotFound: true });
}