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
});
