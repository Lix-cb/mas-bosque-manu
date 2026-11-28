import type { NextFunction, Request, Response } from 'express';

/**
 * Browser access to the API (CORS). The phone apps are not browsers and do not need it;
 * the admin panel and the web builds of the phone apps do.
 *
 * Accepted entries in CORS_ORIGINS:
 * - `private` (default): pages served from this computer or from the local network
 *   (localhost, 10.x, 172.16–31.x, 192.168.x, 169.254.x, *.local). A public website
 *   opened on a phone or laptop of the network cannot call the API from the browser.
 * - `*`: any origin.
 * - Exact origins, e.g. `http://192.168.1.20:5173`.
 *
 * Tokens travel in the Authorization header (never cookies), so CORS is not what
 * protects the accounts; it only keeps unrelated websites out of the browser.
 */
export function isAllowedOrigin(origin: string, allowed: string[]): boolean {
  if (allowed.includes('*') || allowed.includes(origin)) return true;
  return allowed.includes('private') && isLocalNetworkOrigin(origin);
}

export function isLocalNetworkOrigin(origin: string): boolean {
  let url: URL;
  try {
    url = new URL(origin);
  } catch {
    return false;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return false;
  const host = url.hostname.toLowerCase();
  if (host === 'localhost' || host === '[::1]' || host.endsWith('.local')) return true;
  const parts = host.split('.').map((part) => (/^\d{1,3}$/.test(part) ? Number(part) : Number.NaN));
  if (parts.length !== 4 || parts.some((part) => Number.isNaN(part) || part > 255)) return false;
  const [a, b] = parts as [number, number, number, number];
  return a === 127 || a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 169 && b === 254);
}

export function corsMiddleware(allowed: string[]) {
  const anyOrigin = allowed.includes('*');
  return (req: Request, res: Response, next: NextFunction) => {
    const origin = req.get('origin');
    if (origin && isAllowedOrigin(origin, allowed)) {
      res.setHeader('Access-Control-Allow-Origin', anyOrigin ? '*' : origin);
      res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type, X-Report-Secret');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
      res.setHeader('Access-Control-Expose-Headers', 'Content-Disposition');
      res.setHeader('Access-Control-Max-Age', '600');
    }
    if (!anyOrigin) res.setHeader('Vary', 'Origin');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  };
}
