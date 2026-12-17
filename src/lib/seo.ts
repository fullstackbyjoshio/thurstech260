import { SITE } from "../config/site";

function getPublicSiteUrl(value: string | undefined) {
  if (!value) return undefined;
  try {
    const url = new URL(value);
    if (!["http:", "https:"].includes(url.protocol)) return undefined;
    if (
      url.hostname === "localhost" ||
      url.hostname.endsWith(".localhost") ||
      url.hostname.endsWith(".local") ||
      url.hostname === "127.0.0.1" ||
      url.hostname === "[::1]"
    ) return undefined;
    return url.origin;
  } catch {
    return undefined;
  }
}

export const SEO = {
  siteName: SITE.name,
  locale: "en_NG",
  defaultOgImage: "/brand/og-default.jpg",
  siteUrl: getPublicSiteUrl(import.meta.env.PUBLIC_SITE_URL),
  businessId: "urn:thurstech:rc-1577031",
  legalName: SITE.legalName,
  rc: SITE.rc,
  phones: SITE.phones.map(({ tel }) => tel),
  email: SITE.email,
  address: undefined,
  coordinates: undefined,
  hours: undefined,
  sameAs: undefined,
} as const;

export function absoluteSeoUrl(path: string) {
  if (!SEO.siteUrl) return undefined;
  try {
    return new URL(path, SEO.siteUrl).href;
  } catch {
    return undefined;
  }
}

export function canonicalPath(path: string) {
  const parsed = new URL(path, "https://canonical.invalid");
  if (!parsed.pathname.endsWith("/")) parsed.pathname += "/";
  return `${parsed.pathname}${parsed.search}`;
}
