import { describe, expect, it, vi } from 'vitest';
import { createApp } from './index.js';

describe('ListLift Hono Worker API', () => {
  const app = createApp();

  it('returns health status with 9 launch marketplaces', async () => {
    const res = await app.request('/api/v1/health');
    expect(res.status).toBe(200);
    const body = (await res.json()) as { ok: boolean; marketplaces: number };
    expect(body.ok).toBe(true);
    expect(body.marketplaces).toBe(9);
  });

  it('returns 404 for unknown marketplace skill', async () => {
    const res = await app.request('/api/v1/skills/nonexistent');
    expect(res.status).toBe(404);
  });

  it('validates /api/v1/score and returns 400 on invalid marketplace', async () => {
    const bad = await app.request('/api/v1/score', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ marketplace: 'fake-store', title: 'Test' }),
    });
    expect(bad.status).toBe(400);

    const good = await app.request('/api/v1/score', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        marketplace: 'etsy',
        title: 'Handmade Soy Lavender Candle 8oz Amber Jar Gift',
        description:
          'Hand-poured natural soy wax candle in an amber glass jar with pure French lavender essential oil. Burns cleanly for 45 hours.',
      }),
    });
    expect(good.status).toBe(200);
    const body = (await good.json()) as { score: number; marketplace: string };
    expect(body.marketplace).toBe('etsy');
    expect(body.score).toBeGreaterThan(0);
  });

  it('generates 5 rule-compliant titles via /api/v1/title', async () => {
    const res = await app.request('/api/v1/title', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        marketplace: 'amazon',
        productName: 'Bamboo Cutting Board Set',
        brand: 'ChefCraft',
        sizeOrQuantity: '3-Piece',
        keywords: ['kitchen', 'juice groove'],
      }),
    });
    expect(res.status).toBe(200);
    const body = (await res.json()) as { options: Array<{ length: number }>; limit: number };
    expect(body.options).toHaveLength(5);
    expect(body.limit).toBe(200);
  });

  it('generates batch SKUs via /api/v1/sku', async () => {
    const res = await app.request('/api/v1/sku', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        brand: 'AURA',
        items: [{ category: 'Apparel', product: 'Cotton Tee', color: 'Black', size: 'L' }],
      }),
    });
    expect(res.status).toBe(200);
    const body = (await res.json()) as { rows: Array<{ sku: string }> };
    expect(body.rows[0]?.sku).toContain('AURA');
  });

  it('generates full multi-marketplace studio pack via /api/v1/generate and creates a share link', async () => {
    const gen = await app.request('/api/v1/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        productName: 'Soy Wax Lavender Candle',
        brand: 'Solace',
        material: 'Soy Wax',
        sizeOrQuantity: '8oz',
        marketplaces: ['etsy', 'amazon'],
      }),
    });
    expect(gen.status).toBe(200);
    const genBody = (await gen.json()) as { listings: Array<{ marketplace: string }> };
    expect(genBody.listings).toHaveLength(2);

    const share = await app.request('/api/v1/share', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ listing: genBody.listings[0], expiry: '7d' }),
    });
    expect(share.status).toBe(200);
    const shareBody = (await share.json()) as { slug: string; noindex: boolean };
    expect(shareBody.noindex).toBe(true);

    const fetched = await app.request(`/api/v1/listings/${shareBody.slug}`);
    expect(fetched.status).toBe(200);
  });

  it('allows unlimited studio runs and all marketplaces when APP_ENV is development', async () => {
    const devEnv = { APP_ENV: 'development' };
    const payload = {
      productName: 'Handcrafted Brass Table Lamp',
      brand: 'LoomLight',
      material: 'Solid Brass',
      sizeOrQuantity: '14 inch',
      marketplaces: ['amazon', 'etsy', 'flipkart', 'shopify'],
    };

    for (let i = 0; i < 5; i++) {
      const res = await app.request(
        '/api/v1/generate',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'CF-Connecting-IP': '198.51.100.10',
          },
          body: JSON.stringify(payload),
        },
        devEnv,
      );
      expect(res.status).toBe(200);
      const body = (await res.json()) as {
        listings: Array<{ marketplace: string }>;
        usage?: { unlimited?: boolean };
      };
      expect(body.listings).toHaveLength(4);
      expect(body.usage?.unlimited).toBe(true);
    }
  });

  it('enforces daily studio limit and 2-marketplace cap in production', async () => {
    const prodEnv = { APP_ENV: 'production' };
    const payload = {
      productName: 'Organic Linen Throw Pillow Cover',
      brand: 'CalmWeave',
      material: '100% Linen',
      sizeOrQuantity: '18x18 inch',
      marketplaces: ['amazon', 'etsy', 'flipkart', 'shopify'],
    };

    for (let i = 0; i < 3; i++) {
      const res = await app.request(
        '/api/v1/generate',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'CF-Connecting-IP': '198.51.100.25',
          },
          body: JSON.stringify(payload),
        },
        prodEnv,
      );
      expect(res.status).toBe(200);
      const body = (await res.json()) as {
        listings: Array<{ marketplace: string }>;
        usage?: { remaining: number; limit: number; unlimited?: boolean };
      };
      expect(body.listings).toHaveLength(2);
      expect(body.usage?.limit).toBe(3);
      expect(body.usage?.unlimited).toBeUndefined();
    }

    const fourth = await app.request(
      '/api/v1/generate',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'CF-Connecting-IP': '198.51.100.25',
        },
        body: JSON.stringify(payload),
      },
      prodEnv,
    );
    expect(fourth.status).toBe(429);
    const fourthBody = (await fourth.json()) as { limitReached?: boolean };
    expect(fourthBody.limitReached).toBe(true);
  });

  it('supports optional magic-link sign-in and Razorpay sandbox checkout upgrading credits in dev', async () => {
    const devEnv = { APP_ENV: 'development' };
    const meAnon = await app.request('/api/v1/auth/me', {}, devEnv);
    expect(meAnon.status).toBe(200);
    const anonJson = (await meAnon.json()) as { authenticated: boolean };
    expect(anonJson.authenticated).toBe(false);

    const magicRes = await app.request(
      '/api/v1/auth/magic-link',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'seller@listlift.test' }),
      },
      devEnv,
    );
    expect(magicRes.status).toBe(200);
    const magicBody = (await magicRes.json()) as { devLoginUrl?: string };
    expect(magicBody.devLoginUrl).toContain('/api/v1/auth/verify?token=');

    const verifyUrl = new URL(magicBody.devLoginUrl!);
    const verifyRes = await app.request(`${verifyUrl.pathname}${verifyUrl.search}`, {}, devEnv);
    expect(verifyRes.status).toBe(302);
    const cookie = verifyRes.headers.get('Set-Cookie')?.split(';')[0] ?? '';
    expect(cookie).toContain('ll_session=');

    const orderRes = await app.request(
      '/api/v1/billing/create-order',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({ itemId: 'pack_150', currency: 'INR' }),
      },
      devEnv,
    );
    expect(orderRes.status).toBe(200);
    const order = (await orderRes.json()) as {
      orderId: string;
      devPaymentId: string;
      devSignature: string;
    };

    const verifyPay = await app.request(
      '/api/v1/billing/verify-payment',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({
          orderId: order.orderId,
          paymentId: order.devPaymentId,
          signature: order.devSignature,
        }),
      },
      devEnv,
    );
    expect(verifyPay.status).toBe(200);
    const payBody = (await verifyPay.json()) as { ok: boolean; user: { creditsBalance: number } };
    expect(payBody.ok).toBe(true);
    expect(payBody.user.creditsBalance).toBe(150);
  });

  it('routes /api/v1/image-studio through OmniRoute native image-to-image models and signals local fallback on 429 cooldown', async () => {
    const editedUrl = 'data:image/png;base64,' + 'A'.repeat(200);
    let callIdx = 0;
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      if (url.endsWith('/chat/completions')) {
        callIdx++;
        if (callIdx === 1) {
          return new Response(
            JSON.stringify({
              error: { message: 'All credentials for model gemini-2.5-flash-image are cooling down', code: 'model_cooldown' },
            }),
            { status: 429, headers: { 'Content-Type': 'application/json' } },
          );
        }
        return new Response(
          JSON.stringify({
            choices: [{ message: { images: [{ image_url: { url: editedUrl } }] } }],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response('Not mocked', { status: 500 });
    });

    try {
      const res = await app.request(
        '/api/v1/image-studio',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            imageDataUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
            productName: 'Amber Soy Candle 200g',
            style: 'clean-white',
            marketplace: 'flipkart',
          }),
        },
        {
          APP_ENV: 'development',
          OMNIROUTE_BASE_URL: 'http://localhost:20128/v1',
          OMNIROUTE_API_KEY: 'test-omni-key',
        },
      );
      expect(res.status).toBe(200);
      expect(callIdx).toBe(2);
      const body = (await res.json()) as { imageDataUrl: string; engine: string };
      expect(body.engine).toBe('OmniRoute AI Image Edit');
      expect(body.imageDataUrl).toBe(editedUrl);
    } finally {
      fetchSpy.mockRestore();
    }
  });

  it('blocks Incognito/cache-clear, VPN IP-switch, and combined Incognito+VPN bypass attempts', async () => {
    const prodEnv = { APP_ENV: 'production' };
    const payload = {
      productName: 'Handcrafted Ceramic Coffee Mug 350ml',
      brand: 'ClayCraft',
      material: 'Stoneware',
      sizeOrQuantity: '350ml',
      marketplaces: ['amazon', 'etsy'],
    };
    const deviceFp = 'a1b2c3d4e5f60718293a4b5c6d7e8f90';
    const ua = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0.0.0 Safari/537.36';
    let deviceCookie = '';

    // 1. Exhaust 3 free runs in normal browser mode
    for (let i = 0; i < 3; i++) {
      const res = await app.request(
        '/api/v1/generate',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'CF-Connecting-IP': '203.0.113.41',
            'X-LL-FP': deviceFp,
            'User-Agent': ua,
            ...(deviceCookie ? { Cookie: deviceCookie } : {}),
          },
          body: JSON.stringify(payload),
        },
        prodEnv,
      );
      expect(res.status).toBe(200);
      const setCookie = res.headers.get('Set-Cookie');
      if (setCookie && setCookie.includes('ll_did=')) {
        deviceCookie = setCookie.split(';')[0] ?? '';
      }
    }
    expect(deviceCookie).toContain('ll_did=');

    // 2. Incognito / cache-clear attempt (NO cookies, same IP + same hardware FP) -> BLOCKED!
    const incognitoRes = await app.request(
      '/api/v1/generate',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'CF-Connecting-IP': '203.0.113.41',
          'X-LL-FP': deviceFp,
          'User-Agent': ua,
        },
        body: JSON.stringify(payload),
      },
      prodEnv,
    );
    expect(incognitoRes.status).toBe(429);

    // 3. VPN IP-switch attempt (completely different IP, same browser ll_did cookie, different FP) -> BLOCKED!
    const vpnCookieRes = await app.request(
      '/api/v1/generate',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'CF-Connecting-IP': '198.51.100.144',
          'User-Agent': ua,
          Cookie: deviceCookie,
        },
        body: JSON.stringify(payload),
      },
      prodEnv,
    );
    expect(vpnCookieRes.status).toBe(429);

    // 4. Combined Incognito + VPN attempt (NO cookies AND brand-new IP, same device hardware FP) -> BLOCKED!
    const incogPlusVpn = await app.request(
      '/api/v1/generate',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'CF-Connecting-IP': '192.0.2.211',
          'X-LL-FP': deviceFp,
          'User-Agent': ua,
        },
        body: JSON.stringify(payload),
      },
      prodEnv,
    );
    expect(incogPlusVpn.status).toBe(429);
    const incogPlusVpnBody = (await incogPlusVpn.json()) as { blockedBy?: string };
    expect(incogPlusVpnBody.blockedBy).toBe('daily_fingerprint');

    // 5. GET /api/v1/usage immediately reports 0 remaining in Incognito+VPN too
    const usageCheck = await app.request(
      '/api/v1/usage',
      {
        headers: {
          'CF-Connecting-IP': '192.0.2.212',
          'X-LL-FP': deviceFp,
          'User-Agent': ua,
        },
      },
      prodEnv,
    );
    expect(usageCheck.status).toBe(200);
    const usageBody = (await usageCheck.json()) as { remaining: number; used: number };
    expect(usageBody.remaining).toBe(0);
    expect(usageBody.used).toBe(3);

    // 6. sourceTool bucket-hopping attempt ('title') -> BLOCKED!
    const hopRes = await app.request(
      '/api/v1/generate',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'CF-Connecting-IP': '203.0.113.41',
          'X-LL-FP': deviceFp,
          'User-Agent': ua,
        },
        body: JSON.stringify({ ...payload, sourceTool: 'title' }),
      },
      prodEnv,
    );
    expect(hopRes.status).toBe(429);
  });

  it('prevents concurrent TOCTOU parallel burst bypass on /api/v1/generate', async () => {
    const prodEnv = { APP_ENV: 'production' };
    const payload = {
      productName: 'Stainless Steel Insulated Flask 1L',
      brand: 'HydroEdge',
      material: 'Stainless Steel',
      sizeOrQuantity: '1L',
      marketplaces: ['amazon'],
    };

    const responses = await Promise.all(
      Array.from({ length: 6 }, () =>
        app.request(
          '/api/v1/generate',
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'CF-Connecting-IP': '203.0.113.99',
              'X-LL-FP': '11223344556677889900aabbccddeeff',
            },
            body: JSON.stringify(payload),
          },
          prodEnv,
        ),
      ),
    );

    const okCount = responses.filter((r) => r.status === 200).length;
    const blockedCount = responses.filter((r) => r.status === 429).length;
    expect(okCount).toBe(3);
    expect(blockedCount).toBe(3);
  });

  it('tightens anonymous quota on known VPN/datacenter ASN and blocks disposable/fake-referral farming', async () => {
    const prodEnv = { APP_ENV: 'production' };
    const payload = {
      productName: 'Cotton Handloom Bedsheet Queen',
      brand: 'JaipurLoom',
      material: 'Cotton',
      sizeOrQuantity: 'Queen',
      marketplaces: ['flipkart'],
    };

    // Simulate a Cloudflare Request with known VPN ASN (9009 = M247)
    const makeVpnReq = () => {
      const req = new Request('https://listlift.com/api/v1/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'CF-Connecting-IP': '185.220.101.77',
          'X-LL-FP': '99887766554433221100ffeeddccbbaa',
        },
        body: JSON.stringify(payload),
      });
      Object.defineProperty(req, 'cf', {
        value: { asn: 9009, asOrganization: 'M247 Europe SRL', country: 'NL', timezone: 'Europe/Amsterdam' },
      });
      return app.fetch(req, prodEnv);
    };

    const vpn1 = await makeVpnReq();
    expect(vpn1.status).toBe(200);
    const vpn2 = await makeVpnReq();
    expect(vpn2.status).toBe(429);
    const vpn2Body = (await vpn2.json()) as { vpnRestricted?: boolean; blockedBy?: string };
    expect(vpn2Body.vpnRestricted).toBe(true);
    expect(vpn2Body.blockedBy).toBe('vpn_restricted');

    // Disposable email blocked on magic-link
    const dispRes = await app.request(
      '/api/v1/auth/magic-link',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '203.0.113.71' },
        body: JSON.stringify({ email: 'abuser@mailinator.com' }),
      },
      prodEnv,
    );
    expect(dispRes.status).toBe(400);

    // Fake referral code must NOT grant 50 free credits
    const magicDev = await app.request(
      '/api/v1/auth/magic-link',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '203.0.113.72' },
        body: JSON.stringify({ email: 'fresh-user@example.com', referralCode: 'FAKE9999' }),
      },
      { APP_ENV: 'development' },
    );
    const magicBody = (await magicDev.json()) as { devLoginUrl: string };
    const verifyUrl = new URL(magicBody.devLoginUrl);
    const verifyRes = await app.request(`${verifyUrl.pathname}${verifyUrl.search}`, {}, { APP_ENV: 'development' });
    const cookies = verifyRes.headers.get('Set-Cookie') ?? '';
    const sessionCookie = cookies
      .split(/,\s*(?=ll_)/)
      .find((c) => c.startsWith('ll_session='))
      ?.split(';')[0] ?? '';

    const meRes = await app.request('/api/v1/auth/me', { headers: { Cookie: sessionCookie } }, prodEnv);
    const meJson = (await meRes.json()) as { user: { creditsBalance: number } };
    expect(meJson.user.creditsBalance).toBe(0);
  });

  it('atomically decrements paid credit-pack balance on /api/v1/generate instead of granting infinite runs', async () => {
    const devEnv = { APP_ENV: 'development' };
    const prodEnv = { APP_ENV: 'production' };

    // Sign in & purchase 150-credit pack in dev sandbox
    const magic = await app.request(
      '/api/v1/auth/magic-link',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'credit-buyer@example.com' }),
      },
      devEnv,
    );
    const verifyUrl = new URL(((await magic.json()) as { devLoginUrl: string }).devLoginUrl);
    const verifyRes = await app.request(`${verifyUrl.pathname}${verifyUrl.search}`, {}, devEnv);
    const sessionCookie =
      (verifyRes.headers.get('Set-Cookie') ?? '')
        .split(/,\s*(?=ll_)/)
        .find((c) => c.startsWith('ll_session='))
        ?.split(';')[0] ?? '';

    const orderRes = await app.request(
      '/api/v1/billing/create-order',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: sessionCookie },
        body: JSON.stringify({ itemId: 'pack_150', currency: 'INR' }),
      },
      devEnv,
    );
    const order = (await orderRes.json()) as { orderId: string; devPaymentId: string; devSignature: string };
    await app.request(
      '/api/v1/billing/verify-payment',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: sessionCookie },
        body: JSON.stringify({
          orderId: order.orderId,
          paymentId: order.devPaymentId,
          signature: order.devSignature,
        }),
      },
      devEnv,
    );

    // Run 1 generation in production mode -> credits must decrement from 150 to 149
    const genRes = await app.request(
      '/api/v1/generate',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'CF-Connecting-IP': '203.0.113.120',
          Cookie: sessionCookie,
        },
        body: JSON.stringify({
          productName: 'Leather Messenger Laptop Bag',
          brand: 'CraftHide',
          material: 'Full Grain Leather',
          sizeOrQuantity: '15.6 inch',
          marketplaces: ['amazon', 'etsy', 'shopify'],
        }),
      },
      prodEnv,
    );
    expect(genRes.status).toBe(200);
    const genBody = (await genRes.json()) as { listings: unknown[]; usage: { remaining: number } };
    expect(genBody.listings).toHaveLength(3);
    expect(genBody.usage.remaining).toBe(149);

    const meAfter = await app.request('/api/v1/auth/me', { headers: { Cookie: sessionCookie } }, prodEnv);
    const meJson = (await meAfter.json()) as { user: { creditsBalance: number } };
    expect(meJson.user.creditsBalance).toBe(149);
  });

  it('rate-limits /api/v1/fetch-product against scraping floods', async () => {
    const prodEnv = { APP_ENV: 'production' };
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response('<html><head><title>Test Product</title></head><body><h1>Test Product</h1></body></html>', {
        status: 200,
        headers: { 'Content-Type': 'text/html' },
      }),
    );

    try {
      const statuses: number[] = [];
      for (let i = 0; i < 8; i++) {
        const r = await app.request(
          '/api/v1/fetch-product',
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'CF-Connecting-IP': '203.0.113.180',
              'X-LL-FP': 'fedcba9876543210fedcba9876543210',
            },
            body: JSON.stringify({ url: 'https://example.com/products/test-item' }),
          },
          prodEnv,
        );
        statuses.push(r.status);
      }
      expect(statuses.slice(0, 6).every((s) => s === 200)).toBe(true);
      expect(statuses[6]).toBe(429);
      expect(statuses[7]).toBe(429);
    } finally {
      fetchSpy.mockRestore();
    }
  });

  async function signInDev(email: string, referralCode?: string) {
    const devEnv = { APP_ENV: 'development' };
    const magic = await app.request(
      '/api/v1/auth/magic-link',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, ...(referralCode ? { referralCode } : {}) }),
      },
      devEnv,
    );
    const verifyUrl = new URL(((await magic.json()) as { devLoginUrl: string }).devLoginUrl);
    const verifyRes = await app.request(`${verifyUrl.pathname}${verifyUrl.search}`, {}, devEnv);
    return (
      (verifyRes.headers.get('Set-Cookie') ?? '')
        .split(/,\s*(?=ll_)/)
        .find((c) => c.startsWith('ll_session='))
        ?.split(';')[0] ?? ''
    );
  }

  async function hmacHex(secret: string, body: string): Promise<string> {
    const key = await crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode(secret),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign'],
    );
    const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(body));
    return Array.from(new Uint8Array(sig))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }

  it('prevents double-crediting when verify-payment or webhook fires twice for the same order', async () => {
    const devEnv = { APP_ENV: 'development', RAZORPAY_WEBHOOK_SECRET: 'whsec_test_123' };
    const cookie = await signInDev('idempotent@example.com');

    const orderRes = await app.request(
      '/api/v1/billing/create-order',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({ itemId: 'pack_150', currency: 'INR' }),
      },
      devEnv,
    );
    const order = (await orderRes.json()) as { orderId: string; devPaymentId: string; devSignature: string };

    const verify1 = await app.request(
      '/api/v1/billing/verify-payment',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({
          orderId: order.orderId,
          paymentId: order.devPaymentId,
          signature: order.devSignature,
        }),
      },
      devEnv,
    );
    expect(verify1.status).toBe(200);
    expect(((await verify1.json()) as { user: { creditsBalance: number } }).user.creditsBalance).toBe(150);

    // Second verify-payment call must be idempotent
    const verify2 = await app.request(
      '/api/v1/billing/verify-payment',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({
          orderId: order.orderId,
          paymentId: order.devPaymentId,
          signature: order.devSignature,
        }),
      },
      devEnv,
    );
    expect(verify2.status).toBe(200);
    expect(((await verify2.json()) as { user: { creditsBalance: number } }).user.creditsBalance).toBe(150);

    // Replay via webhook must not double-credit
    const whBody = JSON.stringify({
      event: 'order.paid',
      payload: { payment: { entity: { id: order.devPaymentId, order_id: order.orderId } } },
    });
    const whSig = await hmacHex('whsec_test_123', whBody);
    const whRes = await app.request(
      '/api/v1/billing/webhook',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Razorpay-Signature': whSig },
        body: whBody,
      },
      devEnv,
    );
    expect(whRes.status).toBe(200);
    const me = (await (await app.request('/api/v1/auth/me', { headers: { Cookie: cookie } }, devEnv)).json()) as {
      user: { creditsBalance: number };
    };
    expect(me.user.creditsBalance).toBe(150);
  });

  it('activates 365-day annual subscription, returns billing history, and supports cancellation', async () => {
    const devEnv = { APP_ENV: 'development' };
    const cookie = await signInDev('annual-sub@example.com');

    const orderRes = await app.request(
      '/api/v1/billing/create-order',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({ itemId: 'pro_annual', currency: 'INR' }),
      },
      devEnv,
    );
    const order = (await orderRes.json()) as { orderId: string; devPaymentId: string; devSignature: string };

    const verifyRes = await app.request(
      '/api/v1/billing/verify-payment',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({
          orderId: order.orderId,
          paymentId: order.devPaymentId,
          signature: order.devSignature,
        }),
      },
      devEnv,
    );
    expect(verifyRes.status).toBe(200);
    const verifyBody = (await verifyRes.json()) as {
      user: { plan: string; subscription?: { billingInterval?: string; periodEnd?: string; status: string } };
    };
    expect(verifyBody.user.plan).toBe('pro');
    expect(verifyBody.user.subscription?.billingInterval).toBe('annual');
    const periodMs = new Date(verifyBody.user.subscription!.periodEnd!).getTime() - Date.now();
    expect(periodMs).toBeGreaterThan(350 * 24 * 3600 * 1000);

    const histRes = await app.request('/api/v1/billing/history', { headers: { Cookie: cookie } }, devEnv);
    expect(histRes.status).toBe(200);
    const histBody = (await histRes.json()) as { orders: Array<{ orderId: string; itemId: string }>; ledger: unknown[] };
    expect(histBody.orders.some((o) => o.orderId === order.orderId && o.itemId === 'pro_annual')).toBe(true);
    expect(histBody.ledger.length).toBeGreaterThan(0);

    const cancelRes = await app.request(
      '/api/v1/billing/cancel-subscription',
      { method: 'POST', headers: { Cookie: cookie } },
      devEnv,
    );
    expect(cancelRes.status).toBe(200);
    const cancelBody = (await cancelRes.json()) as {
      ok: boolean;
      subscription: { status: string; cancelAtPeriodEnd?: boolean };
    };
    expect(cancelBody.ok).toBe(true);
    expect(cancelBody.subscription.status).toBe('cancelled');
  });

  it('handles payment.failed and refund.processed webhooks safely', async () => {
    const devEnv = { APP_ENV: 'development', RAZORPAY_WEBHOOK_SECRET: 'whsec_test_refund' };
    const cookie = await signInDev('refund-buyer@example.com');

    // 1. Order that fails via webhook
    const ordFail = (await (
      await app.request(
        '/api/v1/billing/create-order',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Cookie: cookie },
          body: JSON.stringify({ itemId: 'pack_150', currency: 'USD' }),
        },
        devEnv,
      )
    ).json()) as { orderId: string; devPaymentId: string };

    const failBody = JSON.stringify({
      event: 'payment.failed',
      payload: { payment: { entity: { id: ordFail.devPaymentId, order_id: ordFail.orderId } } },
    });
    const failRes = await app.request(
      '/api/v1/billing/webhook',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Razorpay-Signature': await hmacHex('whsec_test_refund', failBody),
        },
        body: failBody,
      },
      devEnv,
    );
    expect(failRes.status).toBe(200);

    // 2. Paid order that gets refunded via webhook
    const ordPaid = (await (
      await app.request(
        '/api/v1/billing/create-order',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Cookie: cookie },
          body: JSON.stringify({ itemId: 'pack_150', currency: 'USD' }),
        },
        devEnv,
      )
    ).json()) as { orderId: string; devPaymentId: string; devSignature: string };

    await app.request(
      '/api/v1/billing/verify-payment',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({
          orderId: ordPaid.orderId,
          paymentId: ordPaid.devPaymentId,
          signature: ordPaid.devSignature,
        }),
      },
      devEnv,
    );

    const refBody = JSON.stringify({
      event: 'refund.processed',
      payload: { refund: { entity: { id: 'rfnd_1', payment_id: ordPaid.devPaymentId } } },
    });
    const refRes = await app.request(
      '/api/v1/billing/webhook',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Razorpay-Signature': await hmacHex('whsec_test_refund', refBody),
        },
        body: refBody,
      },
      devEnv,
    );
    expect(refRes.status).toBe(200);

    const hist = (await (await app.request('/api/v1/billing/history', { headers: { Cookie: cookie } }, devEnv)).json()) as {
      orders: Array<{ orderId: string; status: string }>;
    };
    expect(hist.orders.find((o) => o.orderId === ordFail.orderId)?.status).toBe('failed');
    expect(hist.orders.find((o) => o.orderId === ordPaid.orderId)?.status).toBe('refunded');
  });

  it('validates /api/v1/contact and returns 410 for expired shared listings', async () => {
    const devEnv = { APP_ENV: 'development' };

    const badContact = await app.request(
      '/api/v1/contact',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'not-an-email', topic: 'Billing', notes: 'hi' }),
      },
      devEnv,
    );
    expect(badContact.status).toBe(400);

    const goodContact = await app.request(
      '/api/v1/contact',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'seller@example.com', topic: 'Billing & refunds', notes: 'Please check my invoice.' }),
      },
      devEnv,
    );
    expect(goodContact.status).toBe(200);
    expect(((await goodContact.json()) as { ok: boolean }).ok).toBe(true);

    const shareRes = await app.request(
      '/api/v1/share',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ listing: { title: 'Brass Diya Pair', marketplaceName: 'Amazon' }, expiry: '24h' }),
      },
      devEnv,
    );
    expect(shareRes.status).toBe(200);
    const { slug } = (await shareRes.json()) as { slug: string };

    const activeGet = await app.request(`/api/v1/listings/${slug}`, {}, devEnv);
    expect(activeGet.status).toBe(200);

    const nowSpy = vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 25 * 3600 * 1000);
    try {
      const expiredGet = await app.request(`/api/v1/listings/${slug}`, {}, devEnv);
      expect(expiredGet.status).toBe(410);
    } finally {
      nowSpy.mockRestore();
    }
  });

  it('awards +50 referral credits to referrer when referred user completes a paid order', async () => {
    const devEnv = { APP_ENV: 'development' };
    const referrerCookie = await signInDev('referrer@example.com');
    const refMe = (await (
      await app.request('/api/v1/auth/me', { headers: { Cookie: referrerCookie } }, devEnv)
    ).json()) as { user: { referralCode: string; creditsBalance: number } };
    expect(refMe.user.referralCode).toBeTruthy();

    const referredCookie = await signInDev('referred-buyer@example.com', refMe.user.referralCode);
    const order = (await (
      await app.request(
        '/api/v1/billing/create-order',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Cookie: referredCookie },
          body: JSON.stringify({ itemId: 'pack_150', currency: 'INR' }),
        },
        devEnv,
      )
    ).json()) as { orderId: string; devPaymentId: string; devSignature: string };

    const verRes = await app.request(
      '/api/v1/billing/verify-payment',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: referredCookie },
        body: JSON.stringify({
          orderId: order.orderId,
          paymentId: order.devPaymentId,
          signature: order.devSignature,
        }),
      },
      devEnv,
    );
    expect(verRes.status).toBe(200);

    const refAfter = (await (
      await app.request('/api/v1/auth/me', { headers: { Cookie: referrerCookie } }, devEnv)
    ).json()) as { user: { creditsBalance: number } };
    expect(refAfter.user.creditsBalance).toBe(refMe.user.creditsBalance + 50);
  });
});
