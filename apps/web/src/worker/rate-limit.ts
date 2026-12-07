import type { Context } from 'hono';

export interface RateLimitEnv {
  DB?: D1Database;
  APP_ENV?: string;
  DEVICE_TOKEN_SECRET?: string;
  RAZORPAY_KEY_SECRET?: string;
  OMNIROUTE_API_KEY?: string;
  GEMINI_API_KEY?: string;
}

export interface ClientSignals {
  ip: string;
  subnet: string;
  deviceId: string;
  didWasExisting: boolean;
  setCookieHeader: string | null;
  fingerprintHash: string | null;
  passiveSignature: string;
  hasClientFp: boolean;
  isVpnOrDatacenter: boolean;
  vpnReason: string | null;
  cfCountry: string | null;
  cfAsn: number | null;
  cfAsOrg: string | null;
}

export interface QuotaCheckResult {
  allowed: boolean;
  count: number;
  limit: number;
  remaining: number;
  blockedBy?: 'burst' | 'daily_ip' | 'daily_device' | 'daily_fingerprint' | 'daily_account' | 'daily_subnet' | 'vpn_restricted';
  retryAfterSec?: number;
  vpnRestricted?: boolean;
  reservedSubjects?: string[];
}

export const DEVICE_COOKIE_NAME = 'll_did';
const DEVICE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365; // 1 year
const VALID_FP_HEADER_RX = /^[a-f0-9]{16,64}$/i;

// In-memory stores: primary for Vitest / local dev, AND fail-closed fallback if D1 ever hiccups
const memoryDailyCounters = new Map<string, number>();
const memoryBurstCounters = new Map<string, { count: number; expiresAt: number }>();

/** Known VPN, hosting, proxy, and cloud datacenter ASNs. */
const VPN_AND_DATACENTER_ASNS = new Set<number>([
  // Major VPN / Proxy exit providers
  9009,   // M247 (NordVPN, Surfshark, PIA, Proton, etc.)
  212238, // Datacamp Limited (ProtonVPN, Surfshark, etc.)
  60068,  // Datacamp / CDN77
  198093, // PacketHub S.A. (NordVPN)
  396356, // Maxihost / Latitude (VPN exits)
  209103, // Mullvad / 31173 Services
  197226, // Mullvad
  62041,  // Telegram / proxy ranges
  49981,  // WorldStream (VPN exits)
  206092, // IPXO / VPN rental
  204957, // VPN / hosting
  46562,  // Performive / Total Server Solutions (PIA/VPN)
  398493, // ExpressVPN / Lightway
  210743, // Proton AG
  // Major Cloud / Datacenter / VPS providers (headless bots & self-hosted VPNs)
  14061,  // DigitalOcean
  16509,  // Amazon AWS
  14618,  // Amazon AWS
  15169,  // Google Cloud
  396982, // Google Cloud
  8075,   // Microsoft Azure
  24940,  // Hetzner
  16276,  // OVH
  63949,  // Akamai / Linode
  20473,  // Vultr / Choopa
  31898,  // Oracle Cloud
  60781,  // Leaseweb Netherlands
  28753,  // Leaseweb Germany
  51167,  // Contabo
  12876,  // Scaleway / Online SAS
  45102,  // Alibaba Cloud
  132203, // Tencent Cloud
  13335,  // Cloudflare WARP / Workers
  36352,  // ColoCrossing
  53667,  // FranTech / BuyVM
  40676,  // Psychz
  8100,   // QuadraNet
]);

const VPN_ORG_PATTERN =
  /\b(vpn|mullvad|nordvpn|packethub|m247|datacamp|surfshark|proton|expressvpn|cyberghost|windscribe|private internet|tor exit|proxy|hosting|datacenter|digitalocean|hetzner|ovh|linode|vultr|choopa|contabo|leaseweb|scaleway|amazon\.com|aws|google cloud|microsoft azure|oracle cloud|alibaba|tencent|colocrossing|frantech|cloudflare warp)\b/i;

/** Common disposable / throwaway email domains blocked from account & referral farming. */
const DISPOSABLE_EMAIL_DOMAINS = new Set<string>([
  '10minutemail.com',
  '10minutemail.net',
  '20minutemail.com',
  '33mail.com',
  'anonymbox.com',
  'binkmail.com',
  'burnermail.io',
  'discard.email',
  'discardmail.com',
  'dispostable.com',
  'dodgeit.com',
  'drdrb.com',
  'dropmail.me',
  'emailondeck.com',
  'fakeinbox.com',
  'fakemailgenerator.com',
  'getairmail.com',
  'getnada.com',
  'grr.la',
  'guerrillamail.biz',
  'guerrillamail.com',
  'guerrillamail.de',
  'guerrillamail.info',
  'guerrillamail.net',
  'guerrillamail.org',
  'guerrillamailblock.com',
  'harakirimail.com',
  'incognitomail.com',
  'incognitomail.org',
  'inboxbear.com',
  'inboxkitten.com',
  'jetable.org',
  'mailcatch.com',
  'maildrop.cc',
  'mailinator.com',
  'mailinator.net',
  'mailinator2.com',
  'mailnesia.com',
  'mailnull.com',
  'mailsac.com',
  'mailtemp.info',
  'mintemail.com',
  'minuteinbox.com',
  'moakt.com',
  'mohmal.com',
  'mytrashmail.com',
  'nada.email',
  'nada.ltd',
  'nowmymail.com',
  'pokemail.net',
  'putthisinyourspamdatabase.com',
  'quickinbox.com',
  'sharklasers.com',
  'shieldedmail.com',
  'spam4.me',
  'spamavert.com',
  'spambox.us',
  'spamcero.com',
  'spamcorptastic.com',
  'spamex.com',
  'spamfree24.org',
  'spamgourmet.com',
  'spamhole.com',
  'spaml.com',
  'spammotel.com',
  'spamspot.com',
  'temp-mail.io',
  'temp-mail.org',
  'temp-mail.ru',
  'tempail.com',
  'tempe-mail.com',
  'tempemail.co.za',
  'tempemail.com',
  'tempemail.net',
  'tempinbox.com',
  'tempmail.com',
  'tempmail.de',
  'tempmail.eu',
  'tempmail.net',
  'tempmail.org',
  'tempmailaddress.com',
  'tempmailo.com',
  'tempr.email',
  'throwawayemailaddress.com',
  'throwawaymail.com',
  'tmail.ws',
  'tmpmail.net',
  'tmpmail.org',
  'trash-mail.at',
  'trash-mail.com',
  'trashmail.at',
  'trashmail.com',
  'trashmail.de',
  'trashmail.me',
  'trashmail.net',
  'trashmail.org',
  'trashymail.com',
  'wegwerfmail.de',
  'wegwerfmail.net',
  'wegwerfmail.org',
  'yopmail.com',
  'yopmail.fr',
  'yopmail.net',
]);

export function isDisposableEmail(email: string): boolean {
  const domain = email.trim().toLowerCase().split('@')[1] ?? '';
  if (!domain) return true;
  if (DISPOSABLE_EMAIL_DOMAINS.has(domain)) return true;
  // Also catch subdomains of disposable providers (e.g. foo.yopmail.com)
  for (const d of DISPOSABLE_EMAIL_DOMAINS) {
    if (domain.endsWith(`.${d}`)) return true;
  }
  return false;
}

/**
 * Normalizes email aliases so `user+1@gmail.com` and `u.s.e.r@gmail.com` map to one canonical identity
 * for anti-abuse tracking (preventing unlimited free account / referral farming).
 */
export function canonicalizeEmail(email: string): string {
  const clean = email.trim().toLowerCase();
  const [localRaw, domainRaw] = clean.split('@');
  if (!localRaw || !domainRaw) return clean;
  const domain = domainRaw === 'googlemail.com' ? 'gmail.com' : domainRaw;
  let local = localRaw.split('+')[0] ?? localRaw;
  if (domain === 'gmail.com') {
    local = local.replace(/\./g, '');
  }
  return `${local}@${domain}`;
}

async function sha256Hex(input: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function hmacShort(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(message));
  return Array.from(new Uint8Array(sig))
    .slice(0, 12)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length || a.length === 0) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function getSigningSecret(env: RateLimitEnv | undefined): string {
  return (
    env?.DEVICE_TOKEN_SECRET?.trim() ||
    env?.OMNIROUTE_API_KEY?.trim() ||
    env?.GEMINI_API_KEY?.trim() ||
    'listlift-antiabuse-signing-key-v1'
  );
}

function randomHex(bytesLen = 12): string {
  const bytes = new Uint8Array(bytesLen);
  crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function parseCookie(cookieHeader: string | undefined, name: string): string | null {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    if (key === name) return decodeURIComponent(part.slice(idx + 1).trim());
  }
  return null;
}

/** Extract IPv4 /24 or IPv6 /48 prefix so rotating adjacent IPs on the same router/VPN exit share a subnet bucket. */
export function extractSubnetPrefix(ip: string): string {
  const clean = ip.trim().toLowerCase();
  // IPv4
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(clean)) {
    const parts = clean.split('.');
    return `${parts[0]}.${parts[1]}.${parts[2]}.0/24`;
  }
  // IPv6
  if (clean.includes(':')) {
    const groups = clean.split(':').filter(Boolean);
    if (groups.length >= 3) {
      return `${groups.slice(0, 3).join(':')}::/48`;
    }
  }
  return clean || 'local';
}

/** Normalize browser family (OS + engine) so minor version bumps don't break device fingerprint matching. */
function normalizeBrowserFamily(ua: string, chPlatform: string | undefined): string {
  const u = ua.toLowerCase();
  const os = chPlatform
    ? chPlatform.replace(/["']/g, '').toLowerCase()
    : u.includes('windows')
      ? 'win'
      : u.includes('mac os') || u.includes('macintosh')
        ? 'mac'
        : u.includes('android')
          ? 'android'
          : u.includes('iphone') || u.includes('ipad')
            ? 'ios'
            : u.includes('linux')
              ? 'linux'
              : 'other';

  const engine = u.includes('edg/')
    ? 'edge'
    : u.includes('opr/') || u.includes('opera')
      ? 'opera'
      : u.includes('firefox/')
        ? 'firefox'
        : u.includes('chrome/') || u.includes('crios/')
          ? 'chromium'
          : u.includes('safari/')
            ? 'webkit'
            : 'other';

  return `${os}:${engine}`;
}

/** Extracts timezone continent/region prefix (e.g. "Asia", "America", "Europe") for coarse VPN mismatch checks. */
function tzRegion(tz: string | undefined | null): string | null {
  if (!tz || typeof tz !== 'string') return null;
  const slash = tz.indexOf('/');
  if (slash <= 0) return null;
  return tz.slice(0, slash).toLowerCase();
}

/**
 * Extracts all anti-abuse signals from the incoming request and ensures a valid HMAC-signed
 * `ll_did` HttpOnly device cookie exists.
 */
export async function extractClientSignals(
  c: Context,
  env: RateLimitEnv | undefined,
): Promise<ClientSignals> {
  const cfConnectingIp = c.req.header('CF-Connecting-IP')?.trim();
  const xff = c.req.header('X-Forwarded-For')?.split(',')[0]?.trim();
  const ip = cfConnectingIp || xff || 'local';
  const subnet = extractSubnetPrefix(ip);

  // 1. Verify or mint HMAC-signed HttpOnly device cookie (survives VPN IP switches)
  const secret = getSigningSecret(env);
  const rawDidCookie = parseCookie(c.req.header('Cookie'), DEVICE_COOKIE_NAME);
  let deviceId = '';
  let didWasExisting = false;
  let setCookieHeader: string | null = null;

  if (rawDidCookie && rawDidCookie.includes('.')) {
    const [idPart, sigPart] = rawDidCookie.split('.');
    if (idPart && sigPart && /^[a-f0-9]{16,32}$/.test(idPart) && /^[a-f0-9]{24}$/.test(sigPart)) {
      const expectedSig = await hmacShort(secret, idPart);
      if (timingSafeEqualHex(expectedSig, sigPart)) {
        deviceId = idPart;
        didWasExisting = true;
      }
    }
  }

  if (!deviceId) {
    deviceId = randomHex(12);
    const sig = await hmacShort(secret, deviceId);
    const isHttps = c.req.url.startsWith('https://');
    setCookieHeader = `${DEVICE_COOKIE_NAME}=${deviceId}.${sig}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${DEVICE_COOKIE_MAX_AGE}${
      isHttps ? '; Secure' : ''
    }`;
  }

  // 2. Client hardware/browser fingerprint (survives BOTH Incognito/cache-clear AND VPN on the same device!)
  const rawFp = c.req.header('X-LL-FP')?.trim() ?? '';
  const ua = c.req.header('User-Agent') ?? '';
  const chPlatform = c.req.header('Sec-CH-UA-Platform');
  const acceptLang = (c.req.header('Accept-Language') ?? '').split(',')[0]?.trim().toLowerCase() ?? '';
  const family = normalizeBrowserFamily(ua, chPlatform);

  let fingerprintHash: string | null = null;
  let hasClientFp = false;
  if (VALID_FP_HEADER_RX.test(rawFp)) {
    hasClientFp = true;
    // Bind hardware fingerprint to browser OS+engine family so cross-machine collisions are impossible
    fingerprintHash = (await sha256Hex(`ll-fp-v1:${rawFp.toLowerCase()}:${family}`)).slice(0, 28);
  }

  // Passive server-side signature (catches scripted/curl callers who omit X-LL-FP)
  const passiveSignature = (await sha256Hex(`ll-ps-v1:${subnet}:${family}:${acceptLang}`)).slice(0, 24);

  // 3. Cloudflare network metadata for VPN / Datacenter / Proxy detection
  const cf = (c.req.raw as Request & { cf?: Record<string, unknown> }).cf;
  const cfAsn = typeof cf?.asn === 'number' ? cf.asn : null;
  const cfAsOrg = typeof cf?.asOrganization === 'string' ? cf.asOrganization : null;
  const cfCountry = typeof cf?.country === 'string' ? cf.country : null;
  const cfTimezone = typeof cf?.timezone === 'string' ? cf.timezone : null;
  const clientTz = c.req.header('X-LL-TZ')?.trim() || null;

  let isVpnOrDatacenter = false;
  let vpnReason: string | null = null;

  if (cfAsn !== null && VPN_AND_DATACENTER_ASNS.has(cfAsn)) {
    isVpnOrDatacenter = true;
    vpnReason = `asn:${cfAsn}`;
  } else if (cfAsOrg && VPN_ORG_PATTERN.test(cfAsOrg)) {
    isVpnOrDatacenter = true;
    vpnReason = `org:${cfAsOrg.slice(0, 32)}`;
  } else if (clientTz && cfTimezone) {
    // Coarse continent mismatch (e.g. browser says Asia/Kolkata while IP is America/New_York or Europe/Amsterdam)
    const cReg = tzRegion(clientTz);
    const ipReg = tzRegion(cfTimezone);
    if (cReg && ipReg && cReg !== ipReg && !didWasExisting) {
      // Only flag TZ mismatch when combined with fresh/incognito session (reduces false positives for real travelers)
      isVpnOrDatacenter = true;
      vpnReason = `tz_mismatch:${cReg}_vs_${ipReg}`;
    }
  }

  return {
    ip,
    subnet,
    deviceId,
    didWasExisting,
    setCookieHeader,
    fingerprintHash,
    passiveSignature,
    hasClientFp,
    isVpnOrDatacenter,
    vpnReason,
    cfCountry,
    cfAsn,
    cfAsOrg,
  };
}

/** Attach the signed device cookie to the response if newly minted. */
export function attachDeviceCookie(c: Context, signals: ClientSignals): void {
  if (signals.setCookieHeader) {
    c.header('Set-Cookie', signals.setCookieHeader, { append: true });
  }
}

/**
 * Per-minute burst limiter to prevent rapid scraping, DDoS, or scripted floods.
 * Uses D1 minute-buckets when bound (for cross-isolate consistency) + in-memory guard.
 */
export async function checkBurstLimit(
  db: D1Database | undefined,
  signals: ClientSignals,
  bucket: string,
  maxPerMinute: number,
): Promise<{ allowed: boolean; retryAfterSec: number }> {
  const now = Date.now();
  const minuteKey = new Date(now).toISOString().slice(0, 16); // YYYY-MM-DDTHH:MM
  const subjects = [
    `b:${bucket}:ip:${signals.ip}`,
    ...(signals.fingerprintHash ? [`b:${bucket}:fp:${signals.fingerprintHash}`] : []),
  ];

  // Fast in-memory check first (protects D1 from floods inside same isolate)
  for (const subj of subjects) {
    const k = `${minuteKey}:${subj}`;
    const existing = memoryBurstCounters.get(k);
    if (existing && existing.expiresAt > now && existing.count >= maxPerMinute) {
      return { allowed: false, retryAfterSec: Math.max(5, Math.ceil((existing.expiresAt - now) / 1000)) };
    }
  }

  // Periodic lightweight cleanup of stale burst entries
  if (memoryBurstCounters.size > 500) {
    for (const [k, v] of memoryBurstCounters) {
      if (v.expiresAt <= now) memoryBurstCounters.delete(k);
    }
  }

  const expiresAt = Math.ceil(now / 60_000) * 60_000;
  for (const subj of subjects) {
    const k = `${minuteKey}:${subj}`;
    const cur = memoryBurstCounters.get(k);
    const next = cur && cur.expiresAt > now ? cur.count + 1 : 1;
    memoryBurstCounters.set(k, { count: next, expiresAt });
    if (next > maxPerMinute) {
      return { allowed: false, retryAfterSec: Math.max(5, Math.ceil((expiresAt - now) / 1000)) };
    }
  }

  // Also persist in D1 usage_counters under day = minuteKey for multi-POP enforcement
  if (db) {
    try {
      const stmts = subjects.map((subj) =>
        db
          .prepare(
            `INSERT INTO usage_counters (subject, day, tool, count)
             VALUES (?, ?, ?, 1)
             ON CONFLICT(subject, day, tool) DO UPDATE SET count = count + 1`,
          )
          .bind(subj, minuteKey, `burst_${bucket}`),
      );
      await db.batch(stmts);
      const placeholders = subjects.map(() => '?').join(', ');
      const row = await db
        .prepare(
          `SELECT MAX(count) AS max_count FROM usage_counters
           WHERE day = ? AND tool = ? AND subject IN (${placeholders})`,
        )
        .bind(minuteKey, `burst_${bucket}`, ...subjects)
        .first<{ max_count: number | null }>();
      if ((row?.max_count ?? 0) > maxPerMinute) {
        return { allowed: false, retryAfterSec: Math.max(5, Math.ceil((expiresAt - now) / 1000)) };
      }
    } catch (err) {
      console.error('[ListLift burst limiter D1 fallback]', err);
      // In-memory check already ran above (fail-closed inside isolate)
    }
  }

  return { allowed: true, retryAfterSec: 0 };
}

interface SignalRule {
  subject: string;
  limit: number;
  kind: QuotaCheckResult['blockedBy'];
}

function buildDailySignalRules(
  signals: ClientSignals,
  baseLimit: number,
  userId?: string | null,
  options?: { vpnLimit?: number; subnetMultiplier?: number },
): SignalRule[] {
  const effectiveLimit =
    signals.isVpnOrDatacenter && !userId && typeof options?.vpnLimit === 'number'
      ? Math.min(baseLimit, options.vpnLimit)
      : baseLimit;

  const rules: SignalRule[] = [
    { subject: `ip:${signals.ip}`, limit: effectiveLimit, kind: signals.isVpnOrDatacenter && !userId ? 'vpn_restricted' : 'daily_ip' },
    { subject: `did:${signals.deviceId}`, limit: baseLimit, kind: 'daily_device' },
  ];

  if (signals.fingerprintHash) {
    rules.push({ subject: `fp:${signals.fingerprintHash}`, limit: baseLimit, kind: 'daily_fingerprint' });
  } else {
    // Scripted / header-less clients without JS fingerprint share passive subnet+UA bucket
    rules.push({ subject: `ps:${signals.passiveSignature}`, limit: effectiveLimit, kind: 'daily_fingerprint' });
  }

  if (userId) {
    rules.push({ subject: `acct:${userId}`, limit: baseLimit, kind: 'daily_account' });
  }

  // Subnet cap: generous for real shared Wi-Fi/office NAT, tight for VPN/datacenter subnets
  const subnetCap = signals.isVpnOrDatacenter
    ? Math.max(effectiveLimit, 2)
    : Math.max(baseLimit * (options?.subnetMultiplier ?? 3), baseLimit + 4);
  if (signals.ip !== 'local') {
    rules.push({ subject: `sub:${signals.subnet}`, limit: subnetCap, kind: 'daily_subnet' });
  }

  return rules;
}

async function readCountsForSubjects(
  db: D1Database | undefined,
  day: string,
  tool: string,
  subjects: string[],
): Promise<Map<string, number>> {
  const counts = new Map<string, number>();
  if (subjects.length === 0) return counts;

  if (db) {
    try {
      const placeholders = subjects.map(() => '?').join(', ');
      const res = await db
        .prepare(
          `SELECT subject, count FROM usage_counters
           WHERE day = ? AND tool = ? AND subject IN (${placeholders})`,
        )
        .bind(day, tool, ...subjects)
        .all<{ subject: string; count: number }>();
      for (const row of res.results ?? []) {
        counts.set(row.subject, Number(row.count ?? 0));
      }
      return counts;
    } catch (err) {
      console.error('[ListLift quota read D1 fallback]', err);
      // Fall through to in-memory fallback (never fail-open silently!)
    }
  }

  for (const s of subjects) {
    counts.set(s, memoryDailyCounters.get(`${day}:${s}:${tool}`) ?? 0);
  }
  return counts;
}

/**
 * Read-only multi-signal quota inspection (used by GET /api/v1/usage so Incognito / VPN
 * immediately sees the accurate remaining quota on page load).
 */
export async function inspectMultiSignalQuota(
  db: D1Database | undefined,
  signals: ClientSignals,
  tool: string,
  baseLimit: number,
  userId?: string | null,
  options?: { vpnLimit?: number; subnetMultiplier?: number },
): Promise<QuotaCheckResult> {
  const day = new Date().toISOString().slice(0, 10);
  const rules = buildDailySignalRules(signals, baseLimit, userId, options);
  const counts = await readCountsForSubjects(
    db,
    day,
    tool,
    rules.map((r) => r.subject),
  );

  // Determine the tightest remaining allowance across ALL active signals
  const effectiveUserLimit =
    signals.isVpnOrDatacenter && !userId && typeof options?.vpnLimit === 'number'
      ? Math.min(baseLimit, options.vpnLimit)
      : baseLimit;

  let maxPrimaryCount = 0;
  let blockedBy: QuotaCheckResult['blockedBy'] | undefined;

  for (const rule of rules) {
    const used = counts.get(rule.subject) ?? 0;
    if (rule.kind !== 'daily_subnet') {
      maxPrimaryCount = Math.max(maxPrimaryCount, used);
    }
    if (used >= rule.limit && !blockedBy) {
      blockedBy = rule.kind;
    }
  }

  const remaining = blockedBy ? 0 : Math.max(0, effectiveUserLimit - maxPrimaryCount);
  return {
    allowed: !blockedBy,
    count: Math.min(maxPrimaryCount, effectiveUserLimit),
    limit: effectiveUserLimit,
    remaining,
    blockedBy,
    vpnRestricted: signals.isVpnOrDatacenter && !userId,
  };
}

/**
 * Atomically checks AND reserves 1 quota slot across ALL identity signals BEFORE executing
 * expensive work (AI generation, live scraping, email send).
 *
 * Eliminates the TOCTOU parallel-request race condition:
 * 1. Pre-check all signals (fast reject if already exhausted).
 * 2. Atomically increment all signals in one batch.
 * 3. Re-read post-increment values, if a parallel race pushed any signal over its cap,
 *    immediately roll back and return 429!
 */
export async function reserveMultiSignalQuota(
  db: D1Database | undefined,
  signals: ClientSignals,
  tool: string,
  baseLimit: number,
  userId?: string | null,
  options?: { vpnLimit?: number; subnetMultiplier?: number },
): Promise<QuotaCheckResult> {
  const day = new Date().toISOString().slice(0, 10);
  const rules = buildDailySignalRules(signals, baseLimit, userId, options);
  const subjects = rules.map((r) => r.subject);
  const effectiveUserLimit =
    signals.isVpnOrDatacenter && !userId && typeof options?.vpnLimit === 'number'
      ? Math.min(baseLimit, options.vpnLimit)
      : baseLimit;

  // Step 1: Fast pre-check so already-exhausted callers don't inflate counters
  const preCounts = await readCountsForSubjects(db, day, tool, subjects);
  let preMaxPrimary = 0;
  for (const rule of rules) {
    const used = preCounts.get(rule.subject) ?? 0;
    if (rule.kind !== 'daily_subnet') preMaxPrimary = Math.max(preMaxPrimary, used);
    if (used >= rule.limit) {
      return {
        allowed: false,
        count: Math.min(preMaxPrimary, effectiveUserLimit),
        limit: effectiveUserLimit,
        remaining: 0,
        blockedBy: rule.kind,
        vpnRestricted: signals.isVpnOrDatacenter && !userId,
      };
    }
  }

  // Step 2: Atomic increment across ALL signals simultaneously
  let usedD1 = false;
  if (db) {
    try {
      const stmts = subjects.map((subj) =>
        db
          .prepare(
            `INSERT INTO usage_counters (subject, day, tool, count)
             VALUES (?, ?, ?, 1)
             ON CONFLICT(subject, day, tool) DO UPDATE SET count = count + 1`,
          )
          .bind(subj, day, tool),
      );
      await db.batch(stmts);
      usedD1 = true;
    } catch (err) {
      console.error('[ListLift quota reserve D1 fallback]', err);
    }
  }

  // Always update in-memory mirror as well (and primary when D1 is unbound or errored)
  for (const subj of subjects) {
    const key = `${day}:${subj}:${tool}`;
    memoryDailyCounters.set(key, (memoryDailyCounters.get(key) ?? 0) + 1);
  }

  // Step 3: Post-increment race check
  const postCounts = usedD1
    ? await readCountsForSubjects(db, day, tool, subjects)
    : new Map(subjects.map((s) => [s, memoryDailyCounters.get(`${day}:${s}:${tool}`) ?? 1]));

  let postMaxPrimary = 0;
  let racedBlock: QuotaCheckResult['blockedBy'] | undefined;
  for (const rule of rules) {
    const used = postCounts.get(rule.subject) ?? 1;
    if (rule.kind !== 'daily_subnet') postMaxPrimary = Math.max(postMaxPrimary, used);
    if (used > rule.limit && !racedBlock) {
      racedBlock = rule.kind;
    }
  }

  if (racedBlock) {
    // Concurrent race detected, roll back our increment and reject!
    await refundMultiSignalQuota(db, tool, subjects, day);
    return {
      allowed: false,
      count: effectiveUserLimit,
      limit: effectiveUserLimit,
      remaining: 0,
      blockedBy: racedBlock,
      vpnRestricted: signals.isVpnOrDatacenter && !userId,
    };
  }

  return {
    allowed: true,
    count: Math.min(postMaxPrimary, effectiveUserLimit),
    limit: effectiveUserLimit,
    remaining: Math.max(0, effectiveUserLimit - postMaxPrimary),
    vpnRestricted: signals.isVpnOrDatacenter && !userId,
    reservedSubjects: subjects,
  };
}

/** Rolls back a previously reserved quota slot (e.g., if upstream AI fails with 503). */
export async function refundMultiSignalQuota(
  db: D1Database | undefined,
  tool: string,
  subjects: string[] | undefined,
  dayOverride?: string,
): Promise<void> {
  if (!subjects || subjects.length === 0) return;
  const day = dayOverride ?? new Date().toISOString().slice(0, 10);

  for (const subj of subjects) {
    const key = `${day}:${subj}:${tool}`;
    const cur = memoryDailyCounters.get(key) ?? 0;
    memoryDailyCounters.set(key, Math.max(0, cur - 1));
  }

  if (db) {
    try {
      const stmts = subjects.map((subj) =>
        db
          .prepare(
            `UPDATE usage_counters SET count = MAX(0, count - 1)
             WHERE subject = ? AND day = ? AND tool = ?`,
          )
          .bind(subj, day, tool),
      );
      await db.batch(stmts);
    } catch (err) {
      console.error('[ListLift quota refund D1 error]', err);
    }
  }
}

/** Test helper to clear in-memory counters if needed. */
export function _resetMemoryRateLimits(): void {
  memoryDailyCounters.clear();
  memoryBurstCounters.clear();
}
