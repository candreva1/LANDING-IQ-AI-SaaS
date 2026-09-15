import { isIP } from "node:net";

const hostnamePattern = /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;

export function normalizeCustomHostname(value: string): string {
  const input = value.trim().toLowerCase();
  if (!input || input.includes("://") || /[/?#@\\\s]/.test(input)) throw new Error("Enter a hostname only, such as shop.example.com");
  const hostname = input.replace(/\.+$/, "");
  if (!hostname || isIP(hostname) || hostname === "localhost" || hostname.endsWith(".localhost") || hostname.endsWith(".local") || hostname.endsWith(".internal") || hostname.endsWith(".test")) {
    throw new Error("This hostname cannot be used as a public custom domain");
  }
  if (!hostnamePattern.test(hostname)) throw new Error("Enter a valid public hostname");
  return hostname;
}

export function verificationRecord(hostname: string, token: string): string {
  return `_landingiq.${hostname}`;
}

export function verificationValue(token: string): string {
  return `landingiq-verification=${token}`;
}