import type { Hono } from 'hono';
import { z } from 'zod';
import type { WorkerEnv } from './index.js';
import {
  attachDeviceCookie,
  canonicalizeEmail,
  checkBurstLimit,
  extractClientSignals,
  isDisposableEmail,
  refundMultiSignalQuota,
  reserveMultiSignalQuota,
  type ClientSignals,
} from './rate-limit.js';

export type PlanTier = 'free' | 'starter' | 'pro' | 'growth' | 'agency';

export interface BillingCatalogItem {
  id: string;
  type: 'subscription' | 'credit_pack' | 'addon';
  planTier?: PlanTier;
  name: string;
  interval?: 'annual' | 'monthly' | 'one_time';
  amountInr: number;
  amountUsd: number;
  creditsGrant: number;
  aiImagesGrant: number;
  maxChannels: number;
  summary: string;
}

export const BILLING_CATALOG: readonly BillingCatalogItem[] = [
  {
    id: 'starter_annual',
    type: 'subscription',
    planTier: 'starter',
    name: 'Starter Annual',
    interval: 'annual',
    amountInr: 1788,
    amountUsd: 48,
    creditsGrant: 100,
    aiImagesGrant: 0,
    maxChannels: 4,
    summary: '100 listings/mo · 4 channels per photo · ₹149/mo billed yearly',
  },
  {
    id: 'starter_monthly',
    type: 'subscription',
    planTier: 'starter',
    name: 'Starter Monthly',
    interval: 'monthly',
    amountInr: 199,
    amountUsd: 5,
    creditsGrant: 100,
    aiImagesGrant: 0,
    maxChannels: 4,
    summary: '100 listings/mo · 4 channels per photo · cancel anytime',
  },
  {
    id: 'pro_annual',
    type: 'subscription',
    planTier: 'pro',
    name: 'Pro Annual',
    interval: 'annual',
    amountInr: 3588,
    amountUsd: 108,
    creditsGrant: 400,
    aiImagesGrant: 10,
    maxChannels: 9,
    summary: '400 listings/mo · All 9 channels · Listing Doctor · Multilingual · A/B Titles · 50-row Bulk CSV',
  },
  {
    id: 'pro_monthly',
    type: 'subscription',
    planTier: 'pro',
    name: 'Pro Monthly',
    interval: 'monthly',
    amountInr: 399,
    amountUsd: 12,
    creditsGrant: 400,
    aiImagesGrant: 10,
    maxChannels: 9,
    summary: '400 listings/mo · All 9 channels · Listing Doctor · Multilingual · A/B Titles · 50-row Bulk CSV',
  },
  {
    id: 'growth_annual',
    type: 'subscription',
    planTier: 'growth',
    name: 'Growth Annual',
    interval: 'annual',
    amountInr: 9588,
    amountUsd: 288,
    creditsGrant: 1500,
    aiImagesGrant: 50,
    maxChannels: 9,
    summary: '1,500 listings/mo · Cross-List Converter · 500-row Bulk CSV · 50 AI images/mo',
  },
  {
    id: 'growth_monthly',
    type: 'subscription',
    planTier: 'growth',
    name: 'Growth Monthly',
    interval: 'monthly',
    amountInr: 999,
    amountUsd: 29,
    creditsGrant: 1500,
    aiImagesGrant: 50,
    maxChannels: 9,
    summary: '1,500 listings/mo · Cross-List Converter · 500-row Bulk CSV · 50 AI images/mo',
  },
  {
    id: 'agency_annual',
    type: 'subscription',
    planTier: 'agency',
    name: 'Agency Annual',
    interval: 'annual',
    amountInr: 29988,
    amountUsd: 828,
    creditsGrant: 6000,
    aiImagesGrant: 200,
    maxChannels: 9,
    summary: '6,000 listings/mo · 5 seats · Brand Voice workspaces · White-label exports · REST API',
  },
  {
    id: 'agency_monthly',
    type: 'subscription',
    planTier: 'agency',
    name: 'Agency Monthly',
    interval: 'monthly',
    amountInr: 2999,
    amountUsd: 89,
    creditsGrant: 6000,
    aiImagesGrant: 200,
    maxChannels: 9,
    summary: '6,000 listings/mo · 5 seats · Brand Voice workspaces · White-label exports · REST API',
  },
  {
    id: 'pack_150',
    type: 'credit_pack',
    name: '150 Credits Pack (Never Expires)',
    interval: 'one_time',
    amountInr: 299,
    amountUsd: 5,
    creditsGrant: 150,
    aiImagesGrant: 0,
    maxChannels: 9,
    summary: 'Pay once · 150 listing credits that never expire · unlocks all 9 channels',
  },
  {
    id: 'pack_600',
    type: 'credit_pack',
    name: '600 Credits Pack (Never Expires)',
    interval: 'one_time',
    amountInr: 999,
    amountUsd: 15,
    creditsGrant: 600,
    aiImagesGrant: 25,
    maxChannels: 9,
    summary: 'Pay once · 600 listing credits + 25 AI images · never expires',
  },
  {
    id: 'addon_images_50',
    type: 'addon',
    name: '50 AI Product Images',
    interval: 'one_time',
    amountInr: 99,
    amountUsd: 2,
    creditsGrant: 0,
    aiImagesGrant: 50,
    maxChannels: 9,
    summary: '50 AI studio shots & clean background enhancements',
  },
];

const ITEM_ID_ALIASES: Record<string, string> = {
  pro: 'pro_annual',
  starter: 'starter_annual',
  growth: 'growth_annual',
  scale: 'growth_annual',
  agency: 'agency_annual',
};

export interface SubscriptionInfo {
  status: string;
  periodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  itemId?: string | null;
  billingInterval?: string | null;
}

export interface AuthUser {
  id: string;
  email: string;
  name: string | null;
  avatarUrl: string | null;
  plan: PlanTier;
  creditsBalance: number;
  aiImagesBalance: number;
  referralCode: string;
  referredBy?: string | null;
  subscription?: SubscriptionInfo | null;
}

// In-memory stores strictly used when D1 is unbound (local dev / unit tests)
const memUsers = new Map<string, AuthUser>();
const memUsersByEmail = new Map<string, string>();
const memSessions = new Map<string, { userId: string; expiresAt: number }>();
const memMagicLinks = new Map<string, { email: string; expiresAt: number; used: boolean }>();
const memOrders = new Map<
  string,
  {
    orderId: string;
    userId: string;
    itemId: string;
    amountMinor: number;
    currency: string;
    status: string;
    paymentId?: string | null;
    createdAt: string;
  }
>();
const memSubscriptions = new Map<string, SubscriptionInfo>();
const memLedger: Array<{
  id: string;
  userId: string;
  delta: number;
  kind: string;
  resource: string;
  referenceId: string;
  note: string;
  createdAt: string;
}> = [];

const SESSION_COOKIE = 'll_session';

function toSqliteDatetime(date: Date = new Date()): string {
  return date.toISOString().slice(0, 19).replace('T', ' ');
}

function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length || a.length === 0) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function bytesToHex(buf: ArrayBuffer): string {
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function randomToken(bytes = 24): string {
  const arr = new Uint8Array(bytes);
  crypto.getRandomValues(arr);
  return bytesToHex(arr.buffer);
}

async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return bytesToHex(digest);
}

async function hmacSha256Hex(secret: string, payload: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload));
  return bytesToHex(sig);
}

function parseCookie(header: string | undefined, name: string): string | null {
  if (!header) return null;
  const parts = header.split(';');
  for (const part of parts) {
    const [k, ...rest] = part.trim().split('=');
    if (k === name) return decodeURIComponent(rest.join('='));
  }
  return null;
}

function makeReferralCode(email: string): string {
  const prefix = email
    .split('@')[0]
    ?.replace(/[^a-z0-9]/gi, '')
    .toUpperCase()
    .slice(0, 5) || 'LIFT';
  return `${prefix}-${randomToken(3).slice(0, 5).toUpperCase()}`;
}

async function readSubscription(env: WorkerEnv | undefined, userId: string): Promise<SubscriptionInfo | null> {
  if (env?.DB) {
    try {
      const sub = await env.DB.prepare(
        `SELECT status, period_end, item_id, billing_interval, cancel_at_period_end FROM subscriptions WHERE user_id = ? LIMIT 1`,
      )
        .bind(userId)
        .first<{
          status: string;
          period_end: string | null;
          item_id: string | null;
          billing_interval: string | null;
          cancel_at_period_end: number | null;
        }>();
      if (!sub) return null;
      return {
        status: sub.status,
        periodEnd: sub.period_end,
        cancelAtPeriodEnd: Boolean(sub.cancel_at_period_end),
        itemId: sub.item_id,
        billingInterval: sub.billing_interval,
      };
    } catch {
      try {
        const sub = await env.DB.prepare(`SELECT status, period_end FROM subscriptions WHERE user_id = ? LIMIT 1`)
          .bind(userId)
          .first<{ status: string; period_end: string | null }>();
        if (!sub) return null;
        return { status: sub.status, periodEnd: sub.period_end, cancelAtPeriodEnd: false };
      } catch {
        return null;
      }
    }
  }
  return memSubscriptions.get(userId) ?? null;
}

export async function getSessionUser(env: WorkerEnv | undefined, cookieHeader: string | undefined): Promise<AuthUser | null> {
  const rawToken = parseCookie(cookieHeader, SESSION_COOKIE);
  if (!rawToken) return null;
  const tokenHash = await sha256Hex(rawToken);

  if (env?.DB) {
    try {
      const row = await env.DB.prepare(
        `SELECT u.id, u.email, u.name, u.avatar_url, u.plan, u.credits_balance, u.ai_images_balance, u.referral_code
         FROM sessions s JOIN users u ON u.id = s.user_id
         WHERE s.token_hash = ? AND s.expires_at > datetime('now')
         LIMIT 1`,
      )
        .bind(tokenHash)
        .first<{
          id: string;
          email: string;
          name: string | null;
          avatar_url: string | null;
          plan: string;
          credits_balance: number;
          ai_images_balance: number;
          referral_code: string | null;
        }>();
      if (!row) return null;
      let referralCode = row.referral_code;
      if (!referralCode) {
        referralCode = makeReferralCode(row.email);
        await env.DB.prepare(`UPDATE users SET referral_code = ? WHERE id = ? AND referral_code IS NULL`)
          .bind(referralCode, row.id)
          .run();
      }
      let plan = (row.plan as PlanTier) || 'free';
      const subscription = await readSubscription(env, row.id);
      if (plan !== 'free' && subscription?.periodEnd && subscription.periodEnd < toSqliteDatetime(new Date())) {
        plan = 'free';
        subscription.status = 'expired';
        await env.DB.prepare(`UPDATE users SET plan = 'free' WHERE id = ?`).bind(row.id).run();
        await env.DB.prepare(`UPDATE subscriptions SET status = 'expired' WHERE user_id = ?`).bind(row.id).run();
      }
      return {
        id: row.id,
        email: row.email,
        name: row.name,
        avatarUrl: row.avatar_url,
        plan,
        creditsBalance: Number(row.credits_balance ?? 0),
        aiImagesBalance: Number(row.ai_images_balance ?? 0),
        referralCode,
        subscription,
      };
    } catch {
      return null;
    }
  }

  const sess = memSessions.get(tokenHash);
  if (!sess || sess.expiresAt < Date.now()) return null;
  const u = memUsers.get(sess.userId);
  if (!u) return null;
  const sub = memSubscriptions.get(u.id) ?? null;
  if (u.plan !== 'free' && sub?.periodEnd && sub.periodEnd < toSqliteDatetime(new Date())) {
    u.plan = 'free';
    sub.status = 'expired';
  }
  return { ...u, subscription: sub };
}

/**
 * Atomically deducts 1 paid listing credit BEFORE AI generation (prevents infinite credit use & parallel double-spend).
 */
export async function reserveListingCredit(
  env: WorkerEnv | undefined,
  userId: string,
  referenceId: string,
): Promise<{ ok: boolean; remaining: number }> {
  if (env?.DB) {
    try {
      const upd = await env.DB.prepare(
        `UPDATE users SET credits_balance = credits_balance - 1
         WHERE id = ? AND credits_balance > 0`,
      )
        .bind(userId)
        .run();
      if ((upd.meta?.changes ?? 0) === 0) {
        return { ok: false, remaining: 0 };
      }
      const row = await env.DB.prepare(`SELECT credits_balance FROM users WHERE id = ?`)
        .bind(userId)
        .first<{ credits_balance: number }>();
      await env.DB.prepare(
        `INSERT INTO credit_ledger (id, user_id, delta, kind, reference_id, note) VALUES (?, ?, -1, 'studio_generate', ?, 'AI listing generation')`,
      )
        .bind(`led_${randomToken(8)}`, userId, referenceId)
        .run();
      return { ok: true, remaining: Math.max(0, Number(row?.credits_balance ?? 0)) };
    } catch (err) {
      console.error('[ListLift reserveListingCredit error]', err);
      return { ok: false, remaining: 0 };
    }
  }

  const u = memUsers.get(userId);
  if (!u || u.creditsBalance <= 0) return { ok: false, remaining: 0 };
  u.creditsBalance -= 1;
  await insertLedgerRow(env, {
    userId,
    delta: -1,
    kind: 'studio_generate',
    resource: 'listing_credit',
    referenceId,
    note: 'AI listing generation',
  });
  return { ok: true, remaining: u.creditsBalance };
}

/** Refunds 1 listing credit if upstream AI fails with 503 or score < 85. */
export async function refundListingCredit(
  env: WorkerEnv | undefined,
  userId: string,
  referenceId: string,
  note = 'Upstream AI failure refund',
): Promise<void> {
  if (env?.DB) {
    try {
      await env.DB.prepare(`UPDATE users SET credits_balance = credits_balance + 1 WHERE id = ?`)
        .bind(userId)
        .run();
      await insertLedgerRow(env, {
        userId,
        delta: 1,
        kind: 'refund',
        resource: 'listing_credit',
        referenceId,
        note,
      });
    } catch (err) {
      console.error('[ListLift refundListingCredit error]', err);
    }
    return;
  }

  const u = memUsers.get(userId);
  if (u) {
    u.creditsBalance += 1;
    await insertLedgerRow(env, {
      userId,
      delta: 1,
      kind: 'refund',
      resource: 'listing_credit',
      referenceId,
      note,
    });
  }
}

async function reserveAiImageCredit(env: WorkerEnv | undefined, userId: string): Promise<boolean> {
  if (env?.DB) {
    try {
      const upd = await env.DB.prepare(
        `UPDATE users SET ai_images_balance = ai_images_balance - 1
         WHERE id = ? AND ai_images_balance > 0`,
      )
        .bind(userId)
        .run();
      if ((upd.meta?.changes ?? 0) > 0) {
        await insertLedgerRow(env, {
          userId,
          delta: -1,
          kind: 'usage',
          resource: 'ai_image',
          referenceId: `img_${randomToken(6)}`,
          note: 'AI studio product shot',
        });
        return true;
      }
      return false;
    } catch (err) {
      console.error('[ListLift reserveAiImageCredit error]', err);
      return false;
    }
  }
  const u = memUsers.get(userId);
  if (!u || u.aiImagesBalance <= 0) return false;
  u.aiImagesBalance -= 1;
  await insertLedgerRow(env, {
    userId,
    delta: -1,
    kind: 'usage',
    resource: 'ai_image',
    referenceId: `img_${randomToken(6)}`,
    note: 'AI studio product shot',
  });
  return true;
}

async function refundAiImageCredit(env: WorkerEnv | undefined, userId: string): Promise<void> {
  if (env?.DB) {
    try {
      await env.DB.prepare(`UPDATE users SET ai_images_balance = ai_images_balance + 1 WHERE id = ?`)
        .bind(userId)
        .run();
      await insertLedgerRow(env, {
        userId,
        delta: 1,
        kind: 'refund',
        resource: 'ai_image',
        referenceId: `img_ref_${randomToken(6)}`,
        note: 'AI studio image refund',
      });
    } catch (err) {
      console.error('[ListLift refundAiImageCredit error]', err);
    }
    return;
  }
  const u = memUsers.get(userId);
  if (u) {
    u.aiImagesBalance += 1;
    await insertLedgerRow(env, {
      userId,
      delta: 1,
      kind: 'refund',
      resource: 'ai_image',
      referenceId: `img_ref_${randomToken(6)}`,
      note: 'AI studio image refund',
    });
  }
}

async function validateReferralBonus(
  env: WorkerEnv | undefined,
  newUserEmail: string,
  referralCode: string | null | undefined,
  signals?: ClientSignals,
): Promise<{ validReferrerCode: string | null; welcomeCredits: number }> {
  const code = referralCode?.trim().toUpperCase();
  if (!code || code.length < 4 || code.length > 32) {
    return { validReferrerCode: null, welcomeCredits: 0 };
  }
  const newCanonical = canonicalizeEmail(newUserEmail);

  // Verify the referral code belongs to a REAL existing user and isn't self-referral
  let referrerEmail: string | null = null;
  if (env?.DB) {
    try {
      const refUser = await env.DB.prepare(`SELECT email FROM users WHERE referral_code = ? LIMIT 1`)
        .bind(code)
        .first<{ email: string }>();
      referrerEmail = refUser?.email ?? null;
    } catch {
      return { validReferrerCode: null, welcomeCredits: 0 };
    }
  } else {
    for (const u of memUsers.values()) {
      if (u.referralCode.toUpperCase() === code) {
        referrerEmail = u.email;
        break;
      }
    }
  }

  if (!referrerEmail || canonicalizeEmail(referrerEmail) === newCanonical) {
    return { validReferrerCode: null, welcomeCredits: 0 };
  }

  // Prevent referral farming: max 1 referral signup bonus per IP/device/fingerprint per day
  if (signals && env?.APP_ENV !== 'development') {
    const claimQuota = await reserveMultiSignalQuota(env?.DB, signals, 'referral_claim', 1, null, {
      vpnLimit: 0,
      subnetMultiplier: 1,
    });
    if (!claimQuota.allowed) {
      return { validReferrerCode: code, welcomeCredits: 0 };
    }
  }

  // Modest 5 bonus trial credits (never 50 unverified credits)
  return { validReferrerCode: code, welcomeCredits: 5 };
}

async function insertLedgerRow(
  env: WorkerEnv | undefined,
  opts: {
    userId: string;
    delta: number;
    kind: string;
    resource: 'listing_credit' | 'ai_image';
    referenceId: string;
    note: string;
  },
): Promise<void> {
  const id = `led_${randomToken(8)}`;
  const createdAt = toSqliteDatetime(new Date());
  if (env?.DB) {
    try {
      await env.DB.prepare(
        `INSERT INTO credit_ledger (id, user_id, delta, kind, resource, reference_id, note) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
        .bind(id, opts.userId, opts.delta, opts.kind, opts.resource, opts.referenceId, opts.note)
        .run();
      return;
    } catch {
      await env.DB.prepare(
        `INSERT INTO credit_ledger (id, user_id, delta, kind, reference_id, note) VALUES (?, ?, ?, ?, ?, ?)`,
      )
        .bind(id, opts.userId, opts.delta, opts.kind, opts.referenceId, opts.note)
        .run();
      return;
    }
  }
  memLedger.unshift({
    id,
    userId: opts.userId,
    delta: opts.delta,
    kind: opts.kind,
    resource: opts.resource,
    referenceId: opts.referenceId,
    note: opts.note,
    createdAt,
  });
}

async function upsertUser(
  env: WorkerEnv | undefined,
  opts: {
    email: string;
    name?: string | null;
    avatarUrl?: string | null;
    googleSub?: string | null;
    referredBy?: string | null;
    signals?: ClientSignals;
  },
): Promise<AuthUser> {
  const email = opts.email.trim().toLowerCase();
  const refCode = makeReferralCode(email);

  if (env?.DB) {
    const existing = await env.DB.prepare(
      `SELECT id, email, name, avatar_url, plan, credits_balance, ai_images_balance, referral_code, referred_by
       FROM users WHERE email = ? LIMIT 1`,
    )
      .bind(email)
      .first<{
        id: string;
        email: string;
        name: string | null;
        avatar_url: string | null;
        plan: string;
        credits_balance: number;
        ai_images_balance: number;
        referral_code: string | null;
        referred_by: string | null;
      }>();

    if (existing) {
      const persistedRef = existing.referral_code || refCode;
      if (opts.name || opts.avatarUrl || opts.googleSub || !existing.referral_code) {
        await env.DB.prepare(
          `UPDATE users SET name = COALESCE(?, name), avatar_url = COALESCE(?, avatar_url), google_sub = COALESCE(?, google_sub), referral_code = COALESCE(referral_code, ?) WHERE id = ?`,
        )
          .bind(opts.name ?? null, opts.avatarUrl ?? null, opts.googleSub ?? null, persistedRef, existing.id)
          .run();
      }
      return {
        id: existing.id,
        email: existing.email,
        name: opts.name ?? existing.name,
        avatarUrl: opts.avatarUrl ?? existing.avatar_url,
        plan: (existing.plan as PlanTier) || 'free',
        creditsBalance: Number(existing.credits_balance ?? 0),
        aiImagesBalance: Number(existing.ai_images_balance ?? 0),
        referralCode: persistedRef,
        referredBy: existing.referred_by,
        subscription: await readSubscription(env, existing.id),
      };
    }

    const id = `usr_${randomToken(10)}`;
    const { validReferrerCode, welcomeCredits } = await validateReferralBonus(
      env,
      email,
      opts.referredBy,
      opts.signals,
    );
    await env.DB.prepare(
      `INSERT INTO users (id, email, name, avatar_url, google_sub, plan, credits_balance, ai_images_balance, referral_code, referred_by)
       VALUES (?, ?, ?, ?, ?, 'free', ?, 0, ?, ?)`,
    )
      .bind(id, email, opts.name ?? null, opts.avatarUrl ?? null, opts.googleSub ?? null, welcomeCredits, refCode, validReferrerCode)
      .run();

    if (welcomeCredits > 0) {
      await insertLedgerRow(env, {
        userId: id,
        delta: welcomeCredits,
        kind: 'referral',
        resource: 'listing_credit',
        referenceId: `welcome_${validReferrerCode ?? id}`,
        note: 'Referral signup welcome credits',
      });
    }

    return {
      id,
      email,
      name: opts.name ?? null,
      avatarUrl: opts.avatarUrl ?? null,
      plan: 'free',
      creditsBalance: welcomeCredits,
      aiImagesBalance: 0,
      referralCode: refCode,
      referredBy: validReferrerCode,
      subscription: null,
    };
  }

  const existingId = memUsersByEmail.get(email);
  if (existingId && memUsers.has(existingId)) {
    const u = memUsers.get(existingId)!;
    if (opts.name) u.name = opts.name;
    if (opts.avatarUrl) u.avatarUrl = opts.avatarUrl;
    return { ...u, subscription: memSubscriptions.get(u.id) ?? null };
  }
  const { validReferrerCode, welcomeCredits } = await validateReferralBonus(env, email, opts.referredBy, opts.signals);
  const user: AuthUser = {
    id: `usr_${randomToken(8)}`,
    email,
    name: opts.name ?? email.split('@')[0] ?? null,
    avatarUrl: opts.avatarUrl ?? null,
    plan: 'free',
    creditsBalance: welcomeCredits,
    aiImagesBalance: 0,
    referralCode: refCode,
    referredBy: validReferrerCode,
    subscription: null,
  };
  memUsers.set(user.id, user);
  memUsersByEmail.set(email, user.id);
  if (welcomeCredits > 0) {
    await insertLedgerRow(env, {
      userId: user.id,
      delta: welcomeCredits,
      kind: 'referral',
      resource: 'listing_credit',
      referenceId: `welcome_${validReferrerCode ?? user.id}`,
      note: 'Referral signup welcome credits',
    });
  }
  return user;
}

async function createSessionCookie(env: WorkerEnv | undefined, userId: string, isHttps: boolean): Promise<string> {
  const rawToken = randomToken(28);
  const tokenHash = await sha256Hex(rawToken);
  const maxAgeSec = 60 * 60 * 24 * 30; // 30 days
  const expiresSqlite = toSqliteDatetime(new Date(Date.now() + maxAgeSec * 1000));

  if (env?.DB) {
    await env.DB.prepare(`INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)`)
      .bind(tokenHash, userId, expiresSqlite)
      .run();
  } else {
    memSessions.set(tokenHash, { userId, expiresAt: Date.now() + maxAgeSec * 1000 });
  }

  return `${SESSION_COOKIE}=${rawToken}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSec}${isHttps ? '; Secure' : ''}`;
}

async function grantReferralRewardIfFirstPurchase(
  env: WorkerEnv | undefined,
  buyerUserId: string,
  referredByCode: string | null | undefined,
): Promise<void> {
  if (!referredByCode) return;
  const rewardRef = `ref_purchase:${buyerUserId}`;
  if (env?.DB) {
    try {
      const already = await env.DB.prepare(`SELECT id FROM credit_ledger WHERE reference_id = ? LIMIT 1`)
        .bind(rewardRef)
        .first<{ id: string }>();
      if (already) return;
      const referrer = await env.DB.prepare(`SELECT id FROM users WHERE referral_code = ? AND id != ? LIMIT 1`)
        .bind(referredByCode, buyerUserId)
        .first<{ id: string }>();
      if (!referrer) return;
      await env.DB.prepare(`UPDATE users SET credits_balance = credits_balance + 50 WHERE id = ?`)
        .bind(referrer.id)
        .run();
      await insertLedgerRow(env, {
        userId: referrer.id,
        delta: 50,
        kind: 'referral',
        resource: 'listing_credit',
        referenceId: rewardRef,
        note: 'Referral reward (+50 credits)',
      });
    } catch (err) {
      console.error('[ListLift referral reward error]', err);
    }
    return;
  }

  if (memLedger.some((l) => l.referenceId === rewardRef)) return;
  for (const candidate of memUsers.values()) {
    if (candidate.referralCode.toUpperCase() === referredByCode.toUpperCase() && candidate.id !== buyerUserId) {
      candidate.creditsBalance += 50;
      await insertLedgerRow(env, {
        userId: candidate.id,
        delta: 50,
        kind: 'referral',
        resource: 'listing_credit',
        referenceId: rewardRef,
        note: 'Referral reward (+50 credits)',
      });
      break;
    }
  }
}

async function grantPurchase(env: WorkerEnv | undefined, userId: string, item: BillingCatalogItem, referenceId: string): Promise<AuthUser | null> {
  const days = item.interval === 'annual' ? 365 : 30;
  const periodEnd = toSqliteDatetime(new Date(Date.now() + days * 24 * 60 * 60 * 1000));
  const billingInterval = item.interval === 'annual' ? 'annual' : 'monthly';

  if (env?.DB) {
    if (item.planTier) {
      await env.DB.prepare(
        `UPDATE users SET plan = ?, credits_balance = credits_balance + ?, ai_images_balance = ai_images_balance + ? WHERE id = ?`,
      )
        .bind(item.planTier, item.creditsGrant, item.aiImagesGrant, userId)
        .run();
      try {
        await env.DB.prepare(
          `INSERT INTO subscriptions (user_id, provider, status, period_end, item_id, billing_interval, cancel_at_period_end)
           VALUES (?, 'razorpay', 'active', ?, ?, ?, 0)
           ON CONFLICT(user_id) DO UPDATE SET provider = 'razorpay', status = 'active', period_end = excluded.period_end, item_id = excluded.item_id, billing_interval = excluded.billing_interval, cancel_at_period_end = 0`,
        )
          .bind(userId, periodEnd, item.id, billingInterval)
          .run();
      } catch {
        await env.DB.prepare(
          `INSERT INTO subscriptions (user_id, provider, status, period_end) VALUES (?, 'razorpay', 'active', ?)
           ON CONFLICT(user_id) DO UPDATE SET provider = 'razorpay', status = 'active', period_end = excluded.period_end`,
        )
          .bind(userId, periodEnd)
          .run();
      }
    } else {
      await env.DB.prepare(
        `UPDATE users SET credits_balance = credits_balance + ?, ai_images_balance = ai_images_balance + ? WHERE id = ?`,
      )
        .bind(item.creditsGrant, item.aiImagesGrant, userId)
        .run();
    }

    if (item.creditsGrant > 0) {
      await insertLedgerRow(env, {
        userId,
        delta: item.creditsGrant,
        kind: item.type === 'credit_pack' ? 'pack' : 'plan_grant',
        resource: 'listing_credit',
        referenceId,
        note: item.name,
      });
    }
    if (item.aiImagesGrant > 0) {
      await insertLedgerRow(env, {
        userId,
        delta: item.aiImagesGrant,
        kind: 'ai_image_pack',
        resource: 'ai_image',
        referenceId,
        note: `${item.name} (AI shots)`,
      });
    }

    const row = await env.DB.prepare(
      `SELECT id, email, name, avatar_url, plan, credits_balance, ai_images_balance, referral_code, referred_by FROM users WHERE id = ?`,
    )
      .bind(userId)
      .first<{
        id: string;
        email: string;
        name: string | null;
        avatar_url: string | null;
        plan: string;
        credits_balance: number;
        ai_images_balance: number;
        referral_code: string | null;
        referred_by: string | null;
      }>();
    if (row) {
      await grantReferralRewardIfFirstPurchase(env, userId, row.referred_by);
      return {
        id: row.id,
        email: row.email,
        name: row.name,
        avatarUrl: row.avatar_url,
        plan: (row.plan as PlanTier) || 'free',
        creditsBalance: Number(row.credits_balance ?? 0),
        aiImagesBalance: Number(row.ai_images_balance ?? 0),
        referralCode: row.referral_code || makeReferralCode(row.email),
        referredBy: row.referred_by,
        subscription: await readSubscription(env, row.id),
      };
    }
    return null;
  }

  const u = memUsers.get(userId);
  if (!u) return null;
  if (item.planTier) {
    u.plan = item.planTier;
    memSubscriptions.set(userId, {
      status: 'active',
      periodEnd,
      cancelAtPeriodEnd: false,
      itemId: item.id,
      billingInterval,
    });
  }
  u.creditsBalance += item.creditsGrant;
  u.aiImagesBalance += item.aiImagesGrant;
  if (item.creditsGrant > 0) {
    await insertLedgerRow(env, {
      userId,
      delta: item.creditsGrant,
      kind: item.type === 'credit_pack' ? 'pack' : 'plan_grant',
      resource: 'listing_credit',
      referenceId,
      note: item.name,
    });
  }
  if (item.aiImagesGrant > 0) {
    await insertLedgerRow(env, {
      userId,
      delta: item.aiImagesGrant,
      kind: 'ai_image_pack',
      resource: 'ai_image',
      referenceId,
      note: `${item.name} (AI shots)`,
    });
  }
  await grantReferralRewardIfFirstPurchase(env, userId, u.referredBy);
  return { ...u, subscription: memSubscriptions.get(userId) ?? null };
}

async function revokeRefundedPurchase(env: WorkerEnv | undefined, userId: string, item: BillingCatalogItem, referenceId: string): Promise<void> {
  if (env?.DB) {
    if (item.planTier) {
      await env.DB.prepare(`UPDATE users SET plan = 'free' WHERE id = ?`).bind(userId).run();
      await env.DB.prepare(`UPDATE subscriptions SET status = 'refunded' WHERE user_id = ?`).bind(userId).run();
    }
    if (item.creditsGrant > 0 || item.aiImagesGrant > 0) {
      await env.DB.prepare(
        `UPDATE users SET credits_balance = MAX(0, credits_balance - ?), ai_images_balance = MAX(0, ai_images_balance - ?) WHERE id = ?`,
      )
        .bind(item.creditsGrant, item.aiImagesGrant, userId)
        .run();
      if (item.creditsGrant > 0) {
        await insertLedgerRow(env, {
          userId,
          delta: -item.creditsGrant,
          kind: 'refund_revoke',
          resource: 'listing_credit',
          referenceId,
          note: `Refund processed: ${item.name}`,
        });
      }
    }
    return;
  }

  const u = memUsers.get(userId);
  if (!u) return;
  if (item.planTier) {
    u.plan = 'free';
    const sub = memSubscriptions.get(userId);
    if (sub) sub.status = 'refunded';
  }
  u.creditsBalance = Math.max(0, u.creditsBalance - item.creditsGrant);
  u.aiImagesBalance = Math.max(0, u.aiImagesBalance - item.aiImagesGrant);
}

const MagicLinkSchema = z.object({
  email: z.string().trim().email('Enter a valid email address').max(160),
  referralCode: z.string().trim().max(32).optional(),
  redirectTo: z.string().trim().max(200).optional(),
});

const CreateOrderSchema = z.object({
  itemId: z.string().trim().min(2).max(40),
  currency: z.enum(['INR', 'USD']).optional().default('INR'),
});

const VerifyPaymentSchema = z.object({
  orderId: z.string().trim().min(3).max(120),
  paymentId: z.string().trim().min(3).max(120),
  signature: z.string().trim().min(3).max(200),
});

const ImageStudioSchema = z.object({
  imageDataUrl: z.string().min(40).max(450_000),
  style: z.enum(['clean-white', 'lifestyle-studio', 'warm-editorial', 'infographic-ready']).default('clean-white'),
  productName: z.string().trim().max(220).optional().default('Product'),
  marketplace: z.string().trim().max(40).optional().default('amazon'),
});

export function mountAuthAndBillingRoutes(app: Hono<{ Bindings: WorkerEnv }>) {
  const isDev = (env: WorkerEnv | undefined) => env?.APP_ENV === 'development';

  app.get('/api/v1/auth/me', async (c) => {
    const user = await getSessionUser(c.env, c.req.header('Cookie'));
    const devMode = isDev(c.env);
    return c.json({
      authenticated: Boolean(user),
      user,
      devUnlimited: devMode,
      providers: {
        google: Boolean(c.env?.GOOGLE_CLIENT_ID && c.env?.GOOGLE_CLIENT_SECRET),
        magicLink: Boolean(devMode || c.env?.RESEND_API_KEY?.trim()),
        razorpay: Boolean(c.env?.RAZORPAY_KEY_ID && c.env?.RAZORPAY_KEY_SECRET),
        openrouterImages: Boolean(c.env?.OMNIROUTE_BASE_URL?.trim() || c.env?.OPENROUTER_API_KEY?.trim()),
        imageStudio: Boolean(c.env?.OMNIROUTE_BASE_URL?.trim() || c.env?.OPENROUTER_API_KEY?.trim()),
      },
    });
  });

  app.post('/api/v1/auth/magic-link', async (c) => {
    const signals = await extractClientSignals(c, c.env);
    attachDeviceCookie(c, signals);

    if (!isDev(c.env)) {
      const burst = await checkBurstLimit(c.env?.DB, signals, 'magic_link', 3);
      if (!burst.allowed) {
        c.header('Retry-After', String(burst.retryAfterSec));
        return c.json({ error: 'Too many sign-in link requests. Please wait a minute and try again.', limitReached: true }, 429);
      }
    }

    let raw: unknown;
    try {
      raw = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON body.' }, 400);
    }
    const parsed = MagicLinkSchema.safeParse(raw);
    if (!parsed.success) {
      return c.json({ error: 'Enter a valid email address.' }, 400);
    }

    const email = parsed.data.email.toLowerCase();
    if (isDisposableEmail(email)) {
      return c.json(
        { error: 'Disposable or temporary email addresses are not supported. Please use a permanent email address.' },
        400,
      );
    }

    const resendKey = c.env?.RESEND_API_KEY?.trim();
    if (!isDev(c.env) && !resendKey) {
      return c.json(
        { error: 'Email sign-in is not yet enabled here. Please continue with Google.' },
        503,
      );
    }

    if (!isDev(c.env)) {
      const canonical = canonicalizeEmail(email);
      const emailSubject = `em_${(await sha256Hex(canonical)).slice(0, 20)}`;
      const daily = await reserveMultiSignalQuota(c.env?.DB, signals, 'magic_link', 5, emailSubject, {
        vpnLimit: 2,
      });
      if (!daily.allowed) {
        return c.json(
          { error: 'Daily sign-in email limit reached for this device or address. Try Google sign-in or come back tomorrow.', limitReached: true },
          429,
        );
      }
    }

    const rawToken = randomToken(24);
    const tokenHash = await sha256Hex(rawToken);
    const expiresAtMs = Date.now() + 15 * 60 * 1000;
    const expiresSqlite = toSqliteDatetime(new Date(expiresAtMs));

    if (c.env?.DB) {
      await c.env.DB.prepare(`INSERT INTO magic_links (token_hash, email, expires_at) VALUES (?, ?, ?)`)
        .bind(tokenHash, email, expiresSqlite)
        .run();
    } else {
      memMagicLinks.set(tokenHash, { email, expiresAt: expiresAtMs, used: false });
    }

    const origin = new URL(c.req.url).origin;
    const redirectSafe =
      parsed.data.redirectTo && parsed.data.redirectTo.startsWith('/') && !parsed.data.redirectTo.startsWith('//')
        ? parsed.data.redirectTo
        : '/account';
    const verifyUrl = `${origin}/api/v1/auth/verify?token=${encodeURIComponent(rawToken)}&next=${encodeURIComponent(redirectSafe)}${
      parsed.data.referralCode ? `&ref=${encodeURIComponent(parsed.data.referralCode)}` : ''
    }`;

    if (resendKey) {
      try {
        const resendRes = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${resendKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: c.env?.EMAIL_FROM || 'ListLift <login@listlift.com>',
            to: [email],
            subject: 'Your ListLift sign-in link (no password needed)',
            html: `<p>Click below to sign in to ListLift (link expires in 15 minutes):</p><p><a href="${verifyUrl}">Sign in to ListLift</a></p>`,
          }),
        });
        if (resendRes.ok) {
          return c.json({ sent: true, message: `Sign-in link sent to ${email}. Check your inbox.` });
        }
        if (!isDev(c.env)) {
          return c.json({ error: 'Could not deliver sign-in email right now. Try Google sign-in or retry shortly.' }, 502);
        }
      } catch {
        if (!isDev(c.env)) {
          return c.json({ error: 'Email delivery service unreachable. Try Google sign-in or retry shortly.' }, 502);
        }
      }
    }

    return c.json({
      sent: true,
      devLoginUrl: verifyUrl,
      message: 'Local dev mode: click the instant sign-in link below.',
    });
  });

  app.get('/api/v1/auth/verify', async (c) => {
    const rawToken = c.req.query('token');
    const nextParam = c.req.query('next') || '/account';
    const refParam = c.req.query('ref') || null;
    const safeNext = nextParam.startsWith('/') && !nextParam.startsWith('//') ? nextParam : '/account';

    if (!rawToken || rawToken.length < 16) {
      return c.redirect('/account?auth_error=invalid_link', 302);
    }
    const tokenHash = await sha256Hex(rawToken);
    let verifiedEmail: string | null = null;

    if (c.env?.DB) {
      const upd = await c.env.DB.prepare(
        `UPDATE magic_links SET used_at = datetime('now')
         WHERE token_hash = ? AND used_at IS NULL AND expires_at > datetime('now')`,
      )
        .bind(tokenHash)
        .run();
      if ((upd.meta?.changes ?? 0) === 1) {
        const row = await c.env.DB.prepare(`SELECT email FROM magic_links WHERE token_hash = ? LIMIT 1`)
          .bind(tokenHash)
          .first<{ email: string }>();
        verifiedEmail = row?.email ?? null;
      }
    } else {
      const rec = memMagicLinks.get(tokenHash);
      if (rec && !rec.used && rec.expiresAt > Date.now()) {
        rec.used = true;
        verifiedEmail = rec.email;
      }
    }

    if (!verifiedEmail) {
      return c.redirect('/account?auth_error=expired_link', 302);
    }

    const signals = await extractClientSignals(c, c.env);
    const user = await upsertUser(c.env, { email: verifiedEmail, referredBy: refParam, signals });
    const isHttps = c.req.url.startsWith('https://');
    const cookie = await createSessionCookie(c.env, user.id, isHttps);
    c.header('Set-Cookie', cookie);
    attachDeviceCookie(c, signals);
    return c.redirect(safeNext, 302);
  });

  app.get('/api/v1/auth/google', (c) => {
    const clientId = c.env?.GOOGLE_CLIENT_ID?.trim();
    if (!clientId) {
      return c.redirect('/account?auth_error=google_not_configured', 302);
    }
    const origin = new URL(c.req.url).origin;
    const redirectUri = `${origin}/api/v1/auth/google/callback`;
    const state = randomToken(16);
    const nextParam = c.req.query('next') || '/account';
    const refParam = c.req.query('ref')?.trim() || '';
    const safeNext = nextParam.startsWith('/') && !nextParam.startsWith('//') ? nextParam : '/account';
    const isHttps = c.req.url.startsWith('https://');
    const statePayload = JSON.stringify({ state, next: safeNext, ref: refParam || undefined });

    c.header(
      'Set-Cookie',
      `ll_oauth_state=${encodeURIComponent(statePayload)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=600${isHttps ? '; Secure' : ''}`,
    );

    const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    authUrl.searchParams.set('client_id', clientId);
    authUrl.searchParams.set('redirect_uri', redirectUri);
    authUrl.searchParams.set('response_type', 'code');
    authUrl.searchParams.set('scope', 'openid email profile');
    authUrl.searchParams.set('state', state);
    authUrl.searchParams.set('prompt', 'select_account');
    return c.redirect(authUrl.toString(), 302);
  });

  app.get('/api/v1/auth/google/callback', async (c) => {
    const code = c.req.query('code');
    const state = c.req.query('state');
    const clientId = c.env?.GOOGLE_CLIENT_ID?.trim();
    const clientSecret = c.env?.GOOGLE_CLIENT_SECRET?.trim();
    const stored = parseCookie(c.req.header('Cookie'), 'll_oauth_state');
    const isHttps = c.req.url.startsWith('https://');
    c.header(
      'Set-Cookie',
      `ll_oauth_state=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${isHttps ? '; Secure' : ''}`,
    );

    let expectedState = '';
    let safeNext = '/account';
    let refCode: string | null = null;
    if (stored) {
      try {
        const parsedState = JSON.parse(stored) as { state?: string; next?: string; ref?: string };
        expectedState = parsedState.state || '';
        if (parsedState.next && parsedState.next.startsWith('/') && !parsedState.next.startsWith('//')) {
          safeNext = parsedState.next;
        }
        if (parsedState.ref) refCode = parsedState.ref;
      } catch {
        const [legacyState, legacyNext] = stored.split('|');
        expectedState = legacyState || '';
        if (legacyNext && legacyNext.startsWith('/') && !legacyNext.startsWith('//')) {
          safeNext = legacyNext;
        }
      }
    }

    if (!code || !state || !expectedState || state !== expectedState || !clientId || !clientSecret) {
      return c.redirect('/account?auth_error=google_failed', 302);
    }

    try {
      const origin = new URL(c.req.url).origin;
      const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          code,
          client_id: clientId,
          client_secret: clientSecret,
          redirect_uri: `${origin}/api/v1/auth/google/callback`,
          grant_type: 'authorization_code',
        }),
      });
      if (!tokenRes.ok) return c.redirect('/account?auth_error=google_token', 302);
      const tokenJson = (await tokenRes.json()) as { access_token?: string };
      if (!tokenJson.access_token) return c.redirect('/account?auth_error=google_token', 302);

      const userInfoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { Authorization: `Bearer ${tokenJson.access_token}` },
      });
      if (!userInfoRes.ok) return c.redirect('/account?auth_error=google_profile', 302);
      const profile = (await userInfoRes.json()) as {
        sub?: string;
        email?: string;
        email_verified?: boolean;
        name?: string;
        picture?: string;
      };
      if (!profile.email || profile.email_verified === false || isDisposableEmail(profile.email)) {
        return c.redirect('/account?auth_error=google_email', 302);
      }

      const signals = await extractClientSignals(c, c.env);
      const user = await upsertUser(c.env, {
        email: profile.email,
        name: profile.name ?? null,
        avatarUrl: profile.picture ?? null,
        googleSub: profile.sub ?? null,
        referredBy: refCode,
        signals,
      });
      const cookie = await createSessionCookie(c.env, user.id, isHttps);
      c.header('Set-Cookie', cookie, { append: true });
      attachDeviceCookie(c, signals);
      return c.redirect(safeNext, 302);
    } catch {
      return c.redirect('/account?auth_error=google_failed', 302);
    }
  });

  app.post('/api/v1/auth/logout', async (c) => {
    const rawToken = parseCookie(c.req.header('Cookie'), SESSION_COOKIE);
    if (rawToken) {
      const tokenHash = await sha256Hex(rawToken);
      if (c.env?.DB) {
        await c.env.DB.prepare(`DELETE FROM sessions WHERE token_hash = ?`).bind(tokenHash).run();
      } else {
        memSessions.delete(tokenHash);
      }
    }
    const isHttps = c.req.url.startsWith('https://');
    c.header('Set-Cookie', `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${isHttps ? '; Secure' : ''}`);
    return c.json({ ok: true });
  });

  // Billing Catalog & Razorpay Checkout
  app.get('/api/v1/billing/catalog', (c) => {
    return c.json({ items: BILLING_CATALOG });
  });

  app.get('/api/v1/billing/history', async (c) => {
    const user = await getSessionUser(c.env, c.req.header('Cookie'));
    if (!user) return c.json({ error: 'Authentication required.' }, 401);

    if (c.env?.DB) {
      const ordRes = await c.env.DB.prepare(
        `SELECT order_id, item_type, item_id, amount_minor, currency, status, payment_id, created_at
         FROM razorpay_orders WHERE user_id = ? ORDER BY created_at DESC LIMIT 25`,
      )
        .bind(user.id)
        .all<{
          order_id: string;
          item_type: string;
          item_id: string;
          amount_minor: number;
          currency: string;
          status: string;
          payment_id: string | null;
          created_at: string;
        }>();
      const ledRes = await c.env.DB.prepare(
        `SELECT id, delta, kind, reference_id, note, created_at
         FROM credit_ledger WHERE user_id = ? ORDER BY created_at DESC LIMIT 25`,
      )
        .bind(user.id)
        .all<{
          id: string;
          delta: number;
          kind: string;
          reference_id: string | null;
          note: string | null;
          created_at: string;
        }>();

      const orders = (ordRes.results ?? []).map((o) => {
        const item = BILLING_CATALOG.find((i) => i.id === o.item_id);
        return {
          orderId: o.order_id,
          itemId: o.item_id,
          itemName: item?.name ?? o.item_id,
          itemType: o.item_type,
          amountMinor: Number(o.amount_minor ?? 0),
          currency: o.currency,
          status: o.status,
          paymentId: o.payment_id,
          createdAt: o.created_at,
        };
      });
      return c.json({
        subscription: user.subscription ?? null,
        orders,
        ledger: ledRes.results ?? [],
      });
    }

    const orders = Array.from(memOrders.values())
      .filter((o) => o.userId === user.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((o) => ({
        orderId: o.orderId,
        itemId: o.itemId,
        itemName: BILLING_CATALOG.find((i) => i.id === o.itemId)?.name ?? o.itemId,
        itemType: BILLING_CATALOG.find((i) => i.id === o.itemId)?.type ?? 'credit_pack',
        amountMinor: o.amountMinor,
        currency: o.currency,
        status: o.status,
        paymentId: o.paymentId ?? null,
        createdAt: o.createdAt,
      }));
    const ledger = memLedger.filter((l) => l.userId === user.id).slice(0, 25);
    return c.json({
      subscription: user.subscription ?? memSubscriptions.get(user.id) ?? null,
      orders,
      ledger,
    });
  });

  app.post('/api/v1/billing/cancel-subscription', async (c) => {
    const user = await getSessionUser(c.env, c.req.header('Cookie'));
    if (!user) return c.json({ error: 'Authentication required.' }, 401);

    if (c.env?.DB) {
      try {
        await c.env.DB.prepare(
          `UPDATE subscriptions SET status = 'cancelled', cancel_at_period_end = 1 WHERE user_id = ?`,
        )
          .bind(user.id)
          .run();
      } catch {
        await c.env.DB.prepare(`UPDATE subscriptions SET status = 'cancelled' WHERE user_id = ?`)
          .bind(user.id)
          .run();
      }
      const sub = await readSubscription(c.env, user.id);
      return c.json({ ok: true, subscription: sub });
    }

    const sub = memSubscriptions.get(user.id);
    if (sub) {
      sub.status = 'cancelled';
      sub.cancelAtPeriodEnd = true;
    }
    return c.json({ ok: true, subscription: sub ?? null });
  });

  app.post('/api/v1/billing/create-order', async (c) => {
    const user = await getSessionUser(c.env, c.req.header('Cookie'));
    if (!user) {
      return c.json({ error: 'Please sign in with Google or email first to activate a plan or credit pack.', requiresAuth: true }, 401);
    }

    let raw: unknown;
    try {
      raw = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON body.' }, 400);
    }
    const parsed = CreateOrderSchema.safeParse(raw);
    if (!parsed.success) {
      return c.json({ error: 'Invalid plan or pack selected.' }, 400);
    }

    const resolvedId = ITEM_ID_ALIASES[parsed.data.itemId] ?? parsed.data.itemId;
    const item = BILLING_CATALOG.find((i) => i.id === resolvedId);
    if (!item) {
      return c.json({ error: 'Unknown billing item.' }, 404);
    }

    const currency = parsed.data.currency;
    const amountMinor = (currency === 'USD' ? item.amountUsd : item.amountInr) * 100;
    const rzpKeyId = c.env?.RAZORPAY_KEY_ID?.trim();
    const rzpSecret = c.env?.RAZORPAY_KEY_SECRET?.trim();

    if (rzpKeyId && rzpSecret) {
      const auth = btoa(`${rzpKeyId}:${rzpSecret}`);
      const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: amountMinor,
          currency,
          receipt: `ll_${Date.now().toString(36)}`,
          notes: { userId: user.id, itemId: item.id, email: user.email },
        }),
      });
      if (!rzpRes.ok) {
        return c.json({ error: 'Payment gateway could not create an order right now. Please try again shortly.' }, 502);
      }
      const order = (await rzpRes.json()) as { id: string; amount: number; currency: string };
      if (c.env?.DB) {
        await c.env.DB.prepare(
          `INSERT INTO razorpay_orders (order_id, user_id, item_type, item_id, amount_minor, currency, status) VALUES (?, ?, ?, ?, ?, ?, 'created')`,
        )
          .bind(order.id, user.id, item.type, item.id, order.amount, order.currency)
          .run();
      } else {
        memOrders.set(order.id, {
          orderId: order.id,
          userId: user.id,
          itemId: item.id,
          amountMinor: order.amount,
          currency: order.currency,
          status: 'created',
          createdAt: toSqliteDatetime(new Date()),
        });
      }
      return c.json({
        provider: 'razorpay',
        keyId: rzpKeyId,
        orderId: order.id,
        amount: order.amount,
        currency: order.currency,
        item,
        prefill: { email: user.email, name: user.name || '' },
      });
    }

    // Local development sandbox checkout when Razorpay keys are not yet configured
    if (isDev(c.env)) {
      const orderId = `order_dev_${randomToken(8)}`;
      const devPaymentId = `pay_dev_${randomToken(8)}`;
      const devSignature = await hmacSha256Hex('dev_secret', `${orderId}|${devPaymentId}`);
      if (c.env?.DB) {
        await c.env.DB.prepare(
          `INSERT INTO razorpay_orders (order_id, user_id, item_type, item_id, amount_minor, currency, status) VALUES (?, ?, ?, ?, ?, ?, 'created')`,
        )
          .bind(orderId, user.id, item.type, item.id, amountMinor, currency)
          .run();
      } else {
        memOrders.set(orderId, {
          orderId,
          userId: user.id,
          itemId: item.id,
          amountMinor,
          currency,
          status: 'created',
          createdAt: toSqliteDatetime(new Date()),
        });
      }
      return c.json({
        provider: 'razorpay',
        devCheckout: true,
        orderId,
        devPaymentId,
        devSignature,
        amount: amountMinor,
        currency,
        item,
        prefill: { email: user.email, name: user.name || '' },
      });
    }

    return c.json(
      { error: 'Online checkout is temporarily unavailable. Please contact support@listlift.com or try again shortly.' },
      503,
    );
  });

  app.post('/api/v1/billing/verify-payment', async (c) => {
    const user = await getSessionUser(c.env, c.req.header('Cookie'));
    if (!user) return c.json({ error: 'Authentication required.' }, 401);

    let raw: unknown;
    try {
      raw = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON body.' }, 400);
    }
    const parsed = VerifyPaymentSchema.safeParse(raw);
    if (!parsed.success) return c.json({ error: 'Invalid payment verification payload.' }, 400);

    const { orderId, paymentId, signature } = parsed.data;
    const secret = c.env?.RAZORPAY_KEY_SECRET?.trim() || (isDev(c.env) ? 'dev_secret' : '');
    if (!secret) return c.json({ error: 'Payment verification unavailable.' }, 503);

    const expected = await hmacSha256Hex(secret, `${orderId}|${paymentId}`);
    if (!timingSafeEqualHex(expected, signature)) {
      return c.json({ error: 'Payment signature mismatch.' }, 400);
    }

    let itemId: string | null = null;
    if (c.env?.DB) {
      const row = await c.env.DB.prepare(
        `SELECT item_id, status FROM razorpay_orders WHERE order_id = ? AND user_id = ? LIMIT 1`,
      )
        .bind(orderId, user.id)
        .first<{ item_id: string; status: string }>();
      if (!row) return c.json({ error: 'Order not found.' }, 404);
      if (row.status === 'paid') {
        return c.json({ ok: true, alreadyProcessed: true, user });
      }
      const upd = await c.env.DB.prepare(
        `UPDATE razorpay_orders SET status = 'paid', payment_id = ? WHERE order_id = ? AND user_id = ? AND status != 'paid'`,
      )
        .bind(paymentId, orderId, user.id)
        .run();
      if ((upd.meta?.changes ?? 0) !== 1) {
        const latestUser = await getSessionUser(c.env, c.req.header('Cookie'));
        return c.json({ ok: true, alreadyProcessed: true, user: latestUser ?? user });
      }
      itemId = row.item_id;
    } else {
      const rec = memOrders.get(orderId);
      if (!rec || rec.userId !== user.id) return c.json({ error: 'Order not found.' }, 404);
      if (rec.status === 'paid') return c.json({ ok: true, alreadyProcessed: true, user });
      rec.status = 'paid';
      rec.paymentId = paymentId;
      itemId = rec.itemId;
    }

    const item = BILLING_CATALOG.find((i) => i.id === itemId);
    if (!item) return c.json({ error: 'Billing item not found.' }, 404);

    const updatedUser = await grantPurchase(c.env, user.id, item, paymentId);
    return c.json({ ok: true, item, user: updatedUser });
  });

  app.post('/api/v1/billing/webhook', async (c) => {
    const webhookSecret = c.env?.RAZORPAY_WEBHOOK_SECRET?.trim();
    const sig = c.req.header('X-Razorpay-Signature');
    const bodyText = await c.req.text();
    if (!webhookSecret || !sig) {
      return c.json({ error: 'Webhook verification unavailable.' }, 400);
    }
    const expected = await hmacSha256Hex(webhookSecret, bodyText);
    if (!timingSafeEqualHex(expected, sig)) {
      return c.json({ error: 'Invalid webhook signature.' }, 401);
    }
    try {
      const event = JSON.parse(bodyText) as {
        event?: string;
        payload?: {
          payment?: { entity?: { id?: string; order_id?: string } };
          refund?: { entity?: { id?: string; payment_id?: string } };
        };
      };
      const evName = event.event;
      const orderId = event.payload?.payment?.entity?.order_id;
      const paymentId = event.payload?.payment?.entity?.id;

      if ((evName === 'payment.captured' || evName === 'order.paid') && orderId && paymentId) {
        if (c.env?.DB) {
          const ord = await c.env.DB.prepare(
            `SELECT user_id, item_id, status FROM razorpay_orders WHERE order_id = ? LIMIT 1`,
          )
            .bind(orderId)
            .first<{ user_id: string; item_id: string; status: string }>();
          if (ord && ord.status !== 'paid') {
            const upd = await c.env.DB.prepare(
              `UPDATE razorpay_orders SET status = 'paid', payment_id = ? WHERE order_id = ? AND status != 'paid'`,
            )
              .bind(paymentId, orderId)
              .run();
            if ((upd.meta?.changes ?? 0) === 1) {
              const item = BILLING_CATALOG.find((i) => i.id === ord.item_id);
              if (item) await grantPurchase(c.env, ord.user_id, item, paymentId);
            }
          }
        } else {
          const rec = memOrders.get(orderId);
          if (rec && rec.status !== 'paid') {
            rec.status = 'paid';
            rec.paymentId = paymentId;
            const item = BILLING_CATALOG.find((i) => i.id === rec.itemId);
            if (item) await grantPurchase(c.env, rec.userId, item, paymentId);
          }
        }
      } else if (evName === 'payment.failed' && orderId) {
        if (c.env?.DB) {
          await c.env.DB.prepare(
            `UPDATE razorpay_orders SET status = 'failed', payment_id = COALESCE(?, payment_id) WHERE order_id = ? AND status = 'created'`,
          )
            .bind(paymentId ?? null, orderId)
            .run();
        } else {
          const rec = memOrders.get(orderId);
          if (rec && rec.status === 'created') rec.status = 'failed';
        }
      } else if (evName === 'refund.processed' || evName === 'payment.refunded') {
        const refPayId = event.payload?.refund?.entity?.payment_id || paymentId;
        if (refPayId) {
          if (c.env?.DB) {
            const ord = await c.env.DB.prepare(
              `SELECT order_id, user_id, item_id FROM razorpay_orders WHERE payment_id = ? AND status = 'paid' LIMIT 1`,
            )
              .bind(refPayId)
              .first<{ order_id: string; user_id: string; item_id: string }>();
            if (ord) {
              const upd = await c.env.DB.prepare(
                `UPDATE razorpay_orders SET status = 'refunded' WHERE order_id = ? AND status = 'paid'`,
              )
                .bind(ord.order_id)
                .run();
              if ((upd.meta?.changes ?? 0) === 1) {
                const item = BILLING_CATALOG.find((i) => i.id === ord.item_id);
                if (item) await revokeRefundedPurchase(c.env, ord.user_id, item, refPayId);
              }
            }
          } else {
            for (const rec of memOrders.values()) {
              if (rec.paymentId === refPayId && rec.status === 'paid') {
                rec.status = 'refunded';
                const item = BILLING_CATALOG.find((i) => i.id === rec.itemId);
                if (item) await revokeRefundedPurchase(c.env, rec.userId, item, refPayId);
                break;
              }
            }
          }
        }
      }
      return c.json({ received: true });
    } catch {
      return c.json({ error: 'Malformed webhook payload.' }, 400);
    }
  });

  // AI Product Image Studio, OmniRoute Priority #1 (using OMNIROUTE_BASE_URL + OMNIROUTE_API_KEY),
  // with automatic fallback to direct OpenRouter if configured.
  app.post('/api/v1/image-studio', async (c) => {
    const devMode = isDev(c.env);
    const signals = await extractClientSignals(c, c.env);
    attachDeviceCookie(c, signals);
    const user = await getSessionUser(c.env, c.req.header('Cookie'));

    if (!devMode) {
      const burst = await checkBurstLimit(c.env?.DB, signals, 'image_studio', 4);
      if (!burst.allowed) {
        c.header('Retry-After', String(burst.retryAfterSec));
        return c.json({ error: 'Too many image requests in a minute. Please pause briefly.', limitReached: true }, 429);
      }
      if (!user) {
        return c.json({ error: 'Sign in and unlock AI Product Images (₹99 for 50 shots or Growth plan).', requiresAuth: true }, 401);
      }
      if (user.aiImagesBalance <= 0 && user.plan !== 'growth' && user.plan !== 'agency') {
        return c.json({ error: 'Add the 50 AI Product Images pack (₹99 / $2) to enhance product photos.', requiresUpgrade: true }, 402);
      }
    }

    let raw: unknown;
    try {
      raw = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON body.' }, 400);
    }
    const parsed = ImageStudioSchema.safeParse(raw);
    if (!parsed.success) {
      return c.json({ error: 'Upload a valid product image first.' }, 400);
    }

    const omnirouteUrl = c.env?.OMNIROUTE_BASE_URL?.trim().replace(/\/+$/, '') || '';
    const omnirouteKey = c.env?.OMNIROUTE_API_KEY?.trim() || '';
    const openrouterKey = c.env?.OPENROUTER_API_KEY?.trim() || '';

    const hasOmniroute = Boolean(omnirouteUrl && /^https?:\/\//i.test(omnirouteUrl));
    const hasOpenrouter = Boolean(openrouterKey && !/^(your_|paste_|replace_|xxx|changeme)/i.test(openrouterKey));

    if (!hasOmniroute && !hasOpenrouter) {
      return c.json(
        {
          error: 'Cloud AI image studio is not configured on this server. Using Exact-Product Local Studio.',
          fallbackToLocal: true,
        },
        503,
      );
    }

    // Atomically reserve paid image credit BEFORE invoking upstream AI (blocks parallel double-spend)
    let reservedImageCredit = false;
    let reservedPlanSubjects: string[] | undefined;
    if (!devMode && user) {
      const usesPlanAllowance = user.plan === 'growth' || user.plan === 'agency';
      if (usesPlanAllowance) {
        const planImageCap = user.plan === 'agency' ? 150 : 50;
        const planQuota = await reserveMultiSignalQuota(c.env?.DB, signals, 'image_studio_paid', planImageCap, user.id);
        if (!planQuota.allowed) {
          return c.json({ error: 'Daily AI Product Image fair-use limit reached for your plan.', limitReached: true }, 429);
        }
        reservedPlanSubjects = planQuota.reservedSubjects;
      } else {
        const reserved = await reserveAiImageCredit(c.env, user.id);
        if (!reserved) {
          return c.json({ error: 'No AI Product Image credits remaining. Top up on /pricing.', requiresUpgrade: true }, 402);
        }
        reservedImageCredit = true;
      }
    }

    // True image-to-image editing instructions: strictly preserve the seller's ACTUAL uploaded product!
    const editPrompts: Record<string, string> = {
      'clean-white':
        'Keep the exact product from this photo 100% identical (same shape, colors, label, texture, proportions). Remove the current background and place the exact product centered on a pure #FFFFFF white ecommerce studio sweep with a soft natural contact shadow and balanced commercial lighting.',
      'lifestyle-studio':
        'Keep the exact product from this photo 100% identical (same shape, colors, label, texture, proportions). Replace only the background with a sunlit minimalist warm matte tabletop studio scene with soft morning window light and natural contact shadow.',
      'warm-editorial':
        'Keep the exact product from this photo 100% identical (same shape, colors, label, texture, proportions). Replace only the background with warm honed travertine stone and gentle diffused daylight.',
      'infographic-ready':
        'Keep the exact product from this photo 100% identical (same shape, colors, label, texture, proportions). Place it neatly on the left side of a soft warm cream seamless studio backdrop leaving clean open margin space on the right.',
    };

    const extractImageFromChatResponse = (rawText: string): string | null => {
      const checkMsg = (msg: {
        images?: Array<{ image_url?: { url?: string }; url?: string }>;
        content?: string | Array<{ type?: string; image_url?: { url?: string }; inline_data?: { mime_type?: string; data?: string } }>;
      } | undefined): string | null => {
        if (!msg) return null;
        const fromImages = msg.images?.[0]?.image_url?.url ?? msg.images?.[0]?.url ?? null;
        if (fromImages) return fromImages;
        if (Array.isArray(msg.content)) {
          for (const part of msg.content) {
            if (part.image_url?.url) return part.image_url.url;
            if (part.inline_data?.data) {
              return `data:${part.inline_data.mime_type || 'image/png'};base64,${part.inline_data.data}`;
            }
          }
        }
        if (typeof msg.content === 'string') {
          const dataUrlMatch = msg.content.match(/data:image\/(?:png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+/);
          if (dataUrlMatch) return dataUrlMatch[0];
        }
        return null;
      };

      if (rawText.trimStart().startsWith('data:')) {
        for (const line of rawText.split(/\r?\n/)) {
          const trimmed = line.trim();
          if (!trimmed.startsWith('data:')) continue;
          const chunkStr = trimmed.slice(5).trim();
          if (!chunkStr || chunkStr === '[DONE]') continue;
          try {
            const chunk = JSON.parse(chunkStr) as { choices?: Array<{ delta?: any; message?: any }> };
            const found = checkMsg(chunk.choices?.[0]?.message) || checkMsg(chunk.choices?.[0]?.delta);
            if (found) return found;
          } catch {
            // ignore SSE control frames
          }
        }
        return null;
      }

      const data = JSON.parse(rawText) as { choices?: Array<{ message?: any }> };
      return checkMsg(data.choices?.[0]?.message);
    };

    const errors: string[] = [];
    let sawCooldown = false;
    let outputImageUrl: string | null = null;
    let usedEngine = 'ListLift Image Studio';
    const promptBody = `${editPrompts[parsed.data.style] ?? editPrompts['clean-white']} Product context: ${parsed.data.productName}.`;

    // 1. PRIORITY #1: OmniRoute True Image-to-Image Editing Models ONLY
    // (Never falls back to text-to-image Flux Schnell which invents a different product!)
    if (hasOmniroute) {
      const omniHeaders: Record<string, string> = {
        'Content-Type': 'application/json',
        ...(omnirouteKey ? { Authorization: `Bearer ${omnirouteKey}` } : {}),
      };

      const configuredModels = (c.env?.OMNIROUTE_IMAGE_MODEL || '')
        .split(',')
        .map((m) => m.trim())
        .filter(Boolean);
      const omniEditModels =
        configuredModels.length > 0
          ? configuredModels
          : [
              'gemini/gemini-2.5-flash-image',
              'gemini/gemini-3.1-flash-image-preview',
              'gemini/gemini-3-pro-image-preview',
              'openrouter/google/gemini-3.1-flash-image-preview',
            ];

      for (const model of omniEditModels) {
        if (outputImageUrl) break;
        try {
          const res = await fetch(`${omnirouteUrl}/chat/completions`, {
            method: 'POST',
            headers: omniHeaders,
            signal: AbortSignal.timeout(45_000),
            body: JSON.stringify({
              model,
              stream: false,
              modalities: ['image', 'text'],
              messages: [
                {
                  role: 'user',
                  content: [
                    { type: 'text', text: promptBody },
                    { type: 'image_url', image_url: { url: parsed.data.imageDataUrl } },
                  ],
                },
              ],
            }),
          });

          const rawText = await res.text();
          if (!res.ok) {
            if (res.status === 429 || /cooldown|rate_limit|quota/i.test(rawText)) {
              sawCooldown = true;
            }
            let errMsg = `OmniRoute ${model} failed (${res.status})`;
            try {
              const errJson = JSON.parse(rawText) as { error?: { message?: string } };
              if (errJson.error?.message) errMsg = errJson.error.message;
            } catch {
              // ignore non-json error
            }
            errors.push(errMsg);
            continue;
          }

          const candidate = extractImageFromChatResponse(rawText);
          if (candidate) {
            outputImageUrl = candidate;
            usedEngine = 'OmniRoute AI Image Edit';
            break;
          }
          errors.push('Cloud image model returned text without an edited image.');
        } catch {
          errors.push('Cloud image model request timed out.');
        }
      }
    }

    // 2. AUTOMATIC FALLBACK: Direct OpenRouter Image-to-Image (when OPENROUTER_API_KEY is configured)
    if (!outputImageUrl && hasOpenrouter) {
      const imageModel = c.env?.OPENROUTER_IMAGE_MODEL?.trim() || 'google/gemini-2.5-flash-image-preview';
      try {
        const orRes = await fetch('https://openrouter.ai/api/v1/chat/completions', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${openrouterKey}`,
            'Content-Type': 'application/json',
            'HTTP-Referer': 'https://listlift.com',
            'X-Title': 'ListLift Image Studio',
          },
          signal: AbortSignal.timeout(45_000),
          body: JSON.stringify({
            model: imageModel,
            modalities: ['image', 'text'],
            messages: [
              {
                role: 'user',
                content: [
                  { type: 'text', text: promptBody },
                  { type: 'image_url', image_url: { url: parsed.data.imageDataUrl } },
                ],
              },
            ],
          }),
        });

        const rawText = await orRes.text();
        if (!orRes.ok) {
          if (orRes.status === 429) sawCooldown = true;
          errors.push(`OpenRouter image edit failed (${orRes.status}).`);
        } else {
          const candidate = extractImageFromChatResponse(rawText);
          if (candidate) {
            outputImageUrl = candidate;
            usedEngine = 'OpenRouter AI Image Edit';
          } else {
            errors.push('Selected OpenRouter model returned text only.');
          }
        }
      } catch {
        errors.push('OpenRouter image request timed out.');
      }
    }

    if (!outputImageUrl) {
      if (reservedImageCredit && user) {
        await refundAiImageCredit(c.env, user.id);
      }
      if (reservedPlanSubjects) {
        await refundMultiSignalQuota(c.env?.DB, 'image_studio_paid', reservedPlanSubjects);
      }
      return c.json(
        {
          error: sawCooldown
            ? 'Cloud AI image-editing quota is cooling down. Falling back to Exact-Product Local Studio (1600px) so your real product stays unchanged.'
            : 'No cloud image-editing model available right now. Using Exact-Product Local Studio (1600px).',
          fallbackToLocal: true,
          cooldown: sawCooldown,
        },
        sawCooldown ? 429 : 503,
      );
    }

    return c.json({
      imageDataUrl: outputImageUrl,
      style: parsed.data.style,
      engine: usedEngine,
    });
  });
}
