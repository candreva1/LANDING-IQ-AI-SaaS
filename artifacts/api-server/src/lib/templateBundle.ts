import { createHash, randomUUID } from "node:crypto";
import yauzl, { type Entry } from "yauzl";
import {
  collectAssetReferences,
  templateManifestSchema,
  type TemplateManifest,
} from "@workspace/template-system";
import { saveTemplateAsset } from "./templateStorage.ts";

const MAX_BUNDLE_BYTES = 25 * 1024 * 1024;
const MAX_FILES = 100;
const MAX_UNCOMPRESSED_BYTES = 50 * 1024 * 1024;
const safePath = /^(template\.json|preview\.webp|assets\/[a-zA-Z0-9][a-zA-Z0-9._/-]*)$/;
const forbiddenExtension = /\.(?:js|mjs|cjs|jsx|ts|tsx|html?|css|wasm|exe|dll|sh|bat|cmd|php|py|rb|jar)$/i;

export type ParsedBundleAsset = {
  path: string;
  bytes: Buffer;
  mimeType: "image/webp" | "image/png" | "image/jpeg";
  assetType: "preview" | "asset";
};

export type ParsedTemplateBundle = {
  manifest: TemplateManifest;
  assets: ParsedBundleAsset[];
};

function imageType(path: string, bytes: Buffer): ParsedBundleAsset["mimeType"] | null {
  if (bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return "image/png";
  if (bytes.subarray(0, 3).equals(Buffer.from([255, 216, 255]))) return "image/jpeg";
  if (bytes.subarray(0, 4).toString("ascii") === "RIFF" && bytes.subarray(8, 12).toString("ascii") === "WEBP") return "image/webp";
  return path.endsWith(".webp") ? null : null;
}

function readEntry(zip: yauzl.ZipFile, entry: Entry): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    zip.openReadStream(entry, (error, stream) => {
      if (error || !stream) return reject(error ?? new Error("Unable to read ZIP entry"));
      const chunks: Buffer[] = [];
      stream.on("data", (chunk: Buffer) => chunks.push(chunk));
      stream.on("error", reject);
      stream.on("end", () => resolve(Buffer.concat(chunks)));
    });
  });
}

export function parseTemplateBundle(buffer: Buffer): Promise<ParsedTemplateBundle> {
  if (buffer.length < 4 || buffer.length > MAX_BUNDLE_BYTES || buffer.readUInt32LE(0) !== 0x04034b50) {
    return Promise.reject(new Error("The uploaded file is not a valid ZIP bundle"));
  }
  return new Promise((resolve, reject) => {
    yauzl.fromBuffer(buffer, { lazyEntries: true, decodeStrings: true, validateEntrySizes: true }, (error, zip) => {
      if (error || !zip) return reject(error ?? new Error("Unable to open ZIP bundle"));
      const files = new Map<string, Buffer>();
      let count = 0;
      let total = 0;
      let settled = false;
      const fail = (reason: unknown) => {
        if (settled) return;
        settled = true;
        zip.close();
        reject(reason);
      };
      zip.on("error", fail);
      zip.on("entry", async (entry) => {
        try {
          const path = entry.fileName.replace(/\\/g, "/");
          if (path.endsWith("/")) return zip.readEntry();
          count += 1;
          total += entry.uncompressedSize;
          const unixMode = (entry.externalFileAttributes >>> 16) & 0xffff;
          const isSymlink = (unixMode & 0o170000) === 0o120000;
          if (count > MAX_FILES || total > MAX_UNCOMPRESSED_BYTES) throw new Error("Template bundle exceeds extraction limits");
          if (isSymlink || !safePath.test(path) || path.includes("..") || path.startsWith("/") || forbiddenExtension.test(path)) {
            throw new Error(`Unsafe bundle entry: ${path}`);
          }
          files.set(path, await readEntry(zip, entry));
          zip.readEntry();
        } catch (entryError) {
          fail(entryError);
        }
      });
      zip.on("end", () => {
        if (settled) return;
        try {
          const json = files.get("template.json");
          const preview = files.get("preview.webp");
          if (!json || !preview) throw new Error("Bundle must contain template.json and preview.webp");
          const raw = JSON.parse(json.toString("utf8")) as unknown;
          const manifest = templateManifestSchema.parse(raw);
          const assets: ParsedBundleAsset[] = [];
          for (const [path, bytes] of files) {
            if (path === "template.json") continue;
            const mimeType = imageType(path, bytes);
            if (!mimeType || (path === "preview.webp" && mimeType !== "image/webp")) throw new Error(`Unsupported or invalid image: ${path}`);
            assets.push({ path, bytes, mimeType, assetType: path === "preview.webp" ? "preview" : "asset" });
          }
          const available = new Set(assets.map((asset) => `asset://${asset.path}`));
          for (const reference of collectAssetReferences(manifest)) {
            if (!available.has(reference)) throw new Error(`Missing referenced asset: ${reference}`);
          }
          settled = true;
          resolve({ manifest, assets });
        } catch (endError) {
          fail(endError);
        }
      });
      zip.readEntry();
    });
  });
}

export async function persistBundleAssets(bundle: ParsedTemplateBundle) {
  const namespace = randomUUID();
  return Promise.all(
    bundle.assets.map(async (asset) => ({
      path: asset.path,
      objectPath: await saveTemplateAsset(namespace, asset.path, asset.bytes, asset.mimeType),
      fileName: asset.path.split("/").pop() ?? "asset",
      mimeType: asset.mimeType,
      sizeBytes: asset.bytes.length,
      checksum: createHash("sha256").update(asset.bytes).digest("hex"),
      assetType: asset.assetType,
    })),
  );
}