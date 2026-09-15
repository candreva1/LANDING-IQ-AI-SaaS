const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const reservedStoreSlugs = new Set([
  "admin",
  "api",
  "app",
  "dashboard",
  "login",
  "sign-in",
  "sign-up",
  "www",
  "support",
  "help",
  "billing",
  "settings",
  "assets",
  "static",
  "public",
]);

export function normalizeStoreSlug(value: string): string {
  return value.trim().toLowerCase();
}

export function isValidStoreSlug(value: string): boolean {
  const slug = normalizeStoreSlug(value);
  return slug.length <= 100 && slugPattern.test(slug) && !reservedStoreSlugs.has(slug);
}