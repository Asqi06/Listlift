/**
 * Stable, privacy-preserving device signal collector for ListLift anti-abuse.
 * Produces a deterministic SHA-256 hash that stays consistent across page reloads,
 * Incognito / Private windows, cache clears, and VPN IP switches on the same device.
 */

let cachedFpPromise: Promise<string> | null = null;

function getWebGLSignature(): string {
  try {
    const canvas = document.createElement('canvas');
    const gl =
      (canvas.getContext('webgl') as WebGLRenderingContext | null) ||
      (canvas.getContext('experimental-webgl') as WebGLRenderingContext | null);
    if (!gl) return 'no-webgl';
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const vendor = ext ? String(gl.getParameter(ext.UNMASKED_VENDOR_WEBGL) ?? '') : String(gl.getParameter(gl.VENDOR) ?? '');
    const renderer = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) ?? '') : String(gl.getParameter(gl.RENDERER) ?? '');
    const maxTex = String(gl.getParameter(gl.MAX_TEXTURE_SIZE) ?? '');
    return `${vendor}|${renderer}|${maxTex}`;
  } catch {
    return 'webgl-err';
  }
}

function getCanvasSignature(): string {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 220;
    canvas.height = 48;
    const ctx = canvas.getContext('2d');
    if (!ctx) return 'no-2d';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#f6f2eb';
    ctx.fillRect(0, 0, 220, 48);
    ctx.fillStyle = '#0f766e';
    ctx.beginPath();
    ctx.arc(24, 24, 16, 0, Math.PI * 1.65);
    ctx.fill();
    ctx.font = '14px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = '#18181b';
    ctx.fillText('ListLift-FP-v1 #9876', 48, 10);
    ctx.font = 'italic 12px Georgia, serif';
    ctx.fillStyle = 'rgba(217, 119, 6, 0.85)';
    ctx.fillText('Marketplace-Rank', 48, 28);
    return canvas.toDataURL('image/png').slice(-180);
  } catch {
    return 'canvas-err';
  }
}

async function sha256HexClient(input: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Simple deterministic FNV-1a 64-bit fallback for non-secure contexts
  let h1 = 0x811c9dc5;
  let h2 = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 0x01000193);
    h2 = Math.imul(h2 ^ (ch + i), 0x01000193);
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

export function getClientTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || '';
  } catch {
    return '';
  }
}

export async function getDeviceFingerprint(): Promise<string> {
  if (typeof window === 'undefined' || typeof document === 'undefined') return '';
  if (!cachedFpPromise) {
    cachedFpPromise = (async () => {
      const nav = navigator as Navigator & { deviceMemory?: number };
      const scr = window.screen;
      const parts = [
        `scr:${scr?.width ?? 0}x${scr?.height ?? 0}x${scr?.colorDepth ?? 0}@${Math.round((window.devicePixelRatio || 1) * 100)}`,
        `hw:${nav.hardwareConcurrency ?? 0}:${nav.deviceMemory ?? 0}:${nav.maxTouchPoints ?? 0}`,
        `plat:${nav.platform ?? ''}`,
        `lang:${nav.language ?? ''}`,
        `tz:${getClientTimezone()}`,
        `gl:${getWebGLSignature()}`,
        `cv:${getCanvasSignature()}`,
      ];
      return (await sha256HexClient(parts.join('||'))).slice(0, 32);
    })().catch(() => '');
  }
  return cachedFpPromise;
}

export async function getDeviceHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = {};
  const fp = await getDeviceFingerprint();
  if (fp) headers['X-LL-FP'] = fp;
  const tz = getClientTimezone();
  if (tz) headers['X-LL-TZ'] = tz;
  return headers;
}

/**
 * Drop-in wrapper around `fetch()` for `/api/v1/*` requests that attaches
 * incognito-stable device signals (`X-LL-FP`, `X-LL-TZ`) and same-origin cookies.
 */
export async function apiFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const deviceHeaders = await getDeviceHeaders();
  const mergedHeaders = new Headers(init.headers ?? {});
  for (const [k, v] of Object.entries(deviceHeaders)) {
    if (!mergedHeaders.has(k)) mergedHeaders.set(k, v);
  }
  return fetch(input, {
    credentials: 'same-origin',
    ...init,
    headers: mergedHeaders,
  });
}
