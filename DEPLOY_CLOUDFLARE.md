# Deploying ListLift on Cloudflare Workers + OmniRoute via Cloudflare Tunnel

ListLift is architected natively for **Cloudflare Workers + Static Assets + D1 + R2**, with **OmniRoute** running as your primary AI gateway behind a private **Cloudflare Tunnel** (`cloudflared`) and automatic fallback to Gemini / OpenRouter / Groq if OmniRoute is ever unreachable.

---

## 1. Provision Cloudflare D1 & R2

```bash
cd apps/web

# 1. Create production D1 database (copy the returned database_id into wrangler.jsonc)
npx wrangler d1 create listlift-db

# 2. Apply migrations (initial tables + auth/billing/credits)
npx wrangler d1 migrations apply listlift-db --remote

# 3. Create R2 bucket for media/exports
npx wrangler r2 bucket create listlift-media
```

Update `database_id` in `apps/web/wrangler.jsonc` with the real UUID returned by `wrangler d1 create`.

---

## 2. Expose OmniRoute via Cloudflare Tunnel (Zero Open Ports)

Cloudflare Workers run at Cloudflare's edge and cannot reach `http://localhost:...`. Run OmniRoute on any always-on machine or low-cost VPS, then expose it securely through a Cloudflare Tunnel:

```bash
# On the machine running OmniRoute (e.g. listening on http://127.0.0.1:20128)
cloudflared tunnel login
cloudflared tunnel create listlift-omniroute
cloudflared tunnel route dns listlift-omniroute omni.yourdomain.com
```

Create `~/.cloudflared/config.yml`:

```yaml
tunnel: <TUNNEL-UUID>
credentials-file: /root/.cloudflared/<TUNNEL-UUID>.json

ingress:
  - hostname: omni.yourdomain.com
    service: http://127.0.0.1:20128
  - service: http_status:404
```

Start the tunnel service (`cloudflared service install` / `cloudflared tunnel run listlift-omniroute`), and protect OmniRoute with a strong `OMNIROUTE_API_KEY` (and optionally a Cloudflare Access Service Token).

---

## 3. Set Cloudflare Worker Secrets

All keys live exclusively in Cloudflare Worker Secrets (never exposed to browser code):

```bash
cd apps/web

# AI Routing (OmniRoute primary + OpenRouter / Gemini / Groq automatic fallbacks)
npx wrangler secret put OMNIROUTE_BASE_URL       # https://omni.yourdomain.com/v1
npx wrangler secret put OMNIROUTE_API_KEY
npx wrangler secret put OPENROUTER_API_KEY       # Also powers AI Product Images add-on
npx wrangler secret put OPENROUTER_IMAGE_MODEL   # e.g. google/gemini-2.5-flash-image-preview
npx wrangler secret put GEMINI_API_KEY
npx wrangler secret put GROQ_API_KEY

# Razorpay Payments (Subscriptions + Never-Expiring Credit Packs + Add-ons)
npx wrangler secret put RAZORPAY_KEY_ID
npx wrangler secret put RAZORPAY_KEY_SECRET
npx wrangler secret put RAZORPAY_WEBHOOK_SECRET

# Optional Sign-In (Google OAuth + Passwordless Email Magic Link via Resend)
npx wrangler secret put GOOGLE_CLIENT_ID
npx wrangler secret put GOOGLE_CLIENT_SECRET
npx wrangler secret put RESEND_API_KEY
```

Set your Razorpay Webhook URL in the Razorpay Dashboard to:
`https://yourdomain.com/api/v1/billing/webhook` (subscribe to `payment.captured`).

Set your Google OAuth Authorized Redirect URI in Google Cloud Console to:
`https://yourdomain.com/api/v1/auth/google/callback`.

---

## 4. Deploy to Production

`apps/web/wrangler.jsonc` defaults `APP_ENV` to `"production"`, so production deploys **automatically enforce** free daily limits (`3 Studio runs/day`, `2 channels/run`) while local `astro dev` stays unlimited:

```bash
pnpm --filter @listlift/web worker:deploy
```

---

## 5. Production Cost & Failover Summary

- **Static pages (45+ SEO routes)**: served free from Cloudflare Workers Static Assets edge cache.
- **API & Auth/Billing**: runs on Cloudflare Workers Paid (`$5/mo`, waiting on AI/Razorpay network I/O does not consume CPU time).
- **AI Resiliency**: If your OmniRoute tunnel ever restarts, the Worker automatically trips a 2-minute circuit breaker and routes live traffic straight to OpenRouter / Gemini / Groq with zero downtime.
