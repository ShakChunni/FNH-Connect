/**
 * Only trust forwarded addresses when the deployment declares its proxy chain.
 * Vercel replaces X-Forwarded-For with the real visitor address, so there it is
 * trusted without any setting. Other hosts must set TRUST_PROXY_HOPS.
 */
export function getClientIP(
  headers: Headers,
  trustedHops = process.env.TRUST_PROXY_HOPS || (process.env.VERCEL === "1" ? "1" : undefined),
): string {
  if (!trustedHops || !/^[1-9]\d*$/.test(trustedHops)) return "unknown";
  const hops = Number(trustedHops);
  const addresses = headers.get("x-forwarded-for")?.split(",").map((ip) => ip.trim()) ?? [];
  if (hops > 20 || addresses.length < hops) return "unknown";
  const ip = addresses[addresses.length - hops];
  // Header values are also used as log keys. Reject delimiters and unbounded input.
  return ip && ip.length <= 45 && /^[\da-fA-F:.]+$/.test(ip) ? ip : "unknown";
}

/** The address of this request, or the one saved at login when it is not known. */
export function requestIP(headers: Headers, savedAtLogin: string | null): string {
  const ip = getClientIP(headers);
  return ip === "unknown" ? (savedAtLogin ?? ip) : ip;
}
