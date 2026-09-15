import type { Request } from "express";
import { and, eq, inArray } from "drizzle-orm";
import { db, domainsTable, storesTable } from "@workspace/db";
import { isValidStoreSlug } from "./storeSlug";

const defaultPublicStoreDomain = "landingiq.store";

export function publicStoreDomain(): string {
  const configured = (process.env.PUBLIC_STORE_DOMAIN ?? defaultPublicStoreDomain).trim().toLowerCase().replace(/\.+$/, "");
  return /^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/.test(configured) ? configured : defaultPublicStoreDomain;
}

export function normalizeHostname(value: string | undefined): string | null {
  if (!value) return null;
  const hostname = value.trim().toLowerCase().replace(/\.+$/, "").split(":")[0];
  if (!hostname || hostname.length > 253 || hostname.includes("/") || hostname.includes("?") || hostname.includes("#")) return null;
  return hostname;
}

export function requestHostname(req: Request): string | null {
  if (process.env.TRUST_PROXY === "true") return normalizeHostname(req.hostname);
  return normalizeHostname(req.headers.host);
}

export function publicPath(pageSlug: string): string {
  return pageSlug === "home" ? "/" : `/${pageSlug}`;
}

export function publicStoreUrl(storeSlug: string, pageSlug = "home", hostname = `${storeSlug}.${publicStoreDomain()}`): string {
  const scheme = process.env.NODE_ENV === "production" ? "https" : "http";
  return `${scheme}://${hostname}${publicPath(pageSlug)}`;
}

export function isLandingIqStoreHostname(hostname: string | null): boolean {
  if (!hostname) return false;
  const base = publicStoreDomain();
  if (!hostname.endsWith(`.${base}`)) return false;
  const subdomain = hostname.slice(0, -base.length - 1);
  return Boolean(subdomain) && !subdomain.includes(".") && isValidStoreSlug(subdomain);
}

export async function resolvePublicStore(hostname: string | null) {
  if (!hostname) return null;
  const base = publicStoreDomain();
  if (isLandingIqStoreHostname(hostname)) {
    const slug = hostname.slice(0, -base.length - 1);
    const [store] = await db
      .select()
      .from(storesTable)
      .where(and(eq(storesTable.slug, slug), eq(storesTable.status, "published")))
      .limit(1);
    return store ? { store, hostname, kind: "subdomain" as const } : null;
  }

  const [match] = await db
    .select({ store: storesTable })
    .from(domainsTable)
    .innerJoin(storesTable, eq(storesTable.id, domainsTable.storeId))
    .where(and(
      eq(domainsTable.name, hostname),
      inArray(domainsTable.status, ["active", "verified", "connected"]),
      eq(storesTable.status, "published"),
    ))
    .limit(1);
  return match ? { store: match.store, hostname, kind: "custom" as const } : null;
}