/**
 * Strips accidental personal data and leak links from upstream text before storage (plan §4.2, NG3).
 * Upstream summaries are untrusted: leak-site posts can carry sample emails, phone numbers or download links.
 */

const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
// International or local phone numbers: 8+ digits with optional separators, optionally prefixed with +.
const PHONE = /(?<![\w-])(?:\+?\d[\s().-]?){8,15}\d(?![\w-])/g;
const ONION = /\b(?:https?:\/\/)?[a-z0-9-]+(?:\.[a-z0-9-]+)*\.onion\b\S*/gi;
// File-sharing and paste hosts commonly used to distribute leaked samples.
const LEAK_HOST =
  /\b(?:https?:\/\/)?(?:www\.)?(?:mega\.nz|mega\.co\.nz|gofile\.io|anonfiles\.com|pixeldrain\.com|transfer\.sh|sendspace\.com|mediafire\.com|pastebin\.com|ghostbin\.\w+|privatebin\.\w+|t\.me|telegra\.ph|limewire\.com|temp\.sh|file\.io|bashupload\.com)\S*/gi;
const CREDENTIAL_PAIR = /\b(?:password|passwd|pwd|pass)\s*[:=]\s*\S+/gi;
// Card-like 13–19 digit runs (Luhn not checked: anything this shaped is removed).
const CARD = /\b(?:\d[ -]?){13,19}\b/g;
const HTML_TAG = /<[^>]*>/g;
const WHITESPACE = /\s+/g;

export interface SanitizeResult {
  text: string;
  removed: { emails: number; phones: number; leakLinks: number; credentials: number; cards: number };
}

function countAndReplace(input: string, re: RegExp, token: string): [string, number] {
  let n = 0;
  const out = input.replace(re, () => {
    n += 1;
    return token;
  });
  return [out, n];
}

const ENTITIES: Record<string, string> = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'", "&#039;": "'", "&nbsp;": " " };

export function decodeEntities(input: string): string {
  return input
    .replace(/&(?:amp|lt|gt|quot|nbsp|#0?39);/g, (m) => ENTITIES[m] ?? m)
    .replace(/&#(\d+);/g, (_, d: string) => String.fromCodePoint(Number(d)))
    .replace(/&#x([0-9a-f]+);/gi, (_, h: string) => String.fromCodePoint(parseInt(h, 16)));
}

export function sanitizeDetailed(raw: string | null | undefined, maxLength = 2000): SanitizeResult {
  let text = decodeEntities(String(raw ?? "").replace(HTML_TAG, " "));
  const counts: Record<"emails" | "phones" | "onion" | "hosts" | "credentials" | "cards", number> = { emails: 0, phones: 0, onion: 0, hosts: 0, credentials: 0, cards: 0 };
  const steps: Array<[keyof typeof counts, RegExp, string]> = [
    ["onion", ONION, "[link removed]"],
    ["hosts", LEAK_HOST, "[link removed]"],
    ["emails", EMAIL, "[email removed]"],
    ["credentials", CREDENTIAL_PAIR, "[credential removed]"],
    ["cards", CARD, "[number removed]"],
    ["phones", PHONE, "[phone removed]"],
  ];
  for (const [key, re, token] of steps) {
    const [next, n] = countAndReplace(text, re, token);
    text = next;
    counts[key] = n;
  }
  text = text.replace(WHITESPACE, " ").trim();
  if (text.length > maxLength) text = `${text.slice(0, maxLength - 1).trimEnd()}…`;
  return { text, removed: { emails: counts.emails, phones: counts.phones, leakLinks: counts.onion + counts.hosts, credentials: counts.credentials, cards: counts.cards } };
}

export function sanitizeText(raw: string | null | undefined, maxLength = 2000): string {
  return sanitizeDetailed(raw, maxLength).text;
}

/** Only http(s) URLs on non-leak hosts survive. */
export function sanitizeUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  try {
    const u = new URL(raw.trim());
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    if (u.hostname.endsWith(".onion")) return null;
    LEAK_HOST.lastIndex = 0;
    if (LEAK_HOST.test(u.hostname)) return null;
    return u.toString();
  } catch {
    return null;
  }
}
