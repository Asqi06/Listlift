/**
 * Exact-Product Local Studio Composer (1600x1600px, 100% browser Canvas)
 * Preserves the seller's ACTUAL uploaded product pixels (never hallucinates a different item).
 * Performs border-seeded connected background matting, feathered alpha edges, tight subject centering
 * (82% marketplace frame fill), grounded contact shadows, and 4 studio backdrops.
 */

export type StudioImageStyle =
  | 'clean-white'
  | 'lifestyle-studio'
  | 'warm-editorial'
  | 'infographic-ready';

interface Rgb {
  r: number;
  g: number;
  b: number;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode product image.'));
    img.src = src;
  });
}

function colorDist(r1: number, g1: number, b1: number, r2: number, g2: number, b2: number): number {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return Math.sqrt(dr * dr * 0.299 + dg * dg * 0.587 + db * db * 0.114);
}

/**
 * Estimates dominant perimeter background color from image borders and flood-fills only
 * edge-connected background pixels so interior colors on the product are never removed.
 */
function cutOutProductSubject(img: HTMLImageElement): {
  canvas: HTMLCanvasElement;
  bbox: { minX: number; minY: number; maxX: number; maxY: number };
  bgRemovedRatio: number;
} {
  const maxWork = 960;
  const scale = Math.min(1, maxWork / Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height));
  const w = Math.max(1, Math.round((img.naturalWidth || img.width) * scale));
  const h = Math.max(1, Math.round((img.naturalHeight || img.height) * scale));

  const work = document.createElement('canvas');
  work.width = w;
  work.height = h;
  const ctx = work.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Canvas 2D context unavailable.');
  ctx.drawImage(img, 0, 0, w, h);

  const imageData = ctx.getImageData(0, 0, w, h);
  const d = imageData.data;

  // Sample opaque border pixels around all 4 edges (skip transparent pixels so transparent PNGs aren't treated as black)
  const samples: Rgb[] = [];
  let transparentBorderPixels = 0;
  let totalBorderSamples = 0;
  const step = Math.max(1, Math.floor(Math.min(w, h) / 40));
  const collectSample = (p: number) => {
    totalBorderSamples++;
    if ((d[p + 3] ?? 255) < 200) {
      transparentBorderPixels++;
      return;
    }
    samples.push({ r: d[p]!, g: d[p + 1]!, b: d[p + 2]! });
  };
  for (let x = 0; x < w; x += step) {
    collectSample(x * 4);
    collectSample(((h - 1) * w + x) * 4);
  }
  for (let y = 0; y < h; y += step) {
    collectSample(y * w * 4);
    collectSample((y * w + (w - 1)) * 4);
  }

  let bgRemovedRatio = transparentBorderPixels / Math.max(1, totalBorderSamples);

  // Only run opaque-color flood-fill if the image has mostly opaque border pixels
  if (samples.length >= Math.max(4, Math.floor(totalBorderSamples * 0.25))) {
    // Median-like robust border reference color
    const medR = [...samples].sort((a, b) => a.r - b.r)[Math.floor(samples.length / 2)]!.r;
    const medG = [...samples].sort((a, b) => a.g - b.g)[Math.floor(samples.length / 2)]!.g;
    const medB = [...samples].sort((a, b) => a.b - b.b)[Math.floor(samples.length / 2)]!.b;

    // Compute border variance to pick a safe tolerance (tighter for busy backgrounds, wider for smooth backdrops)
    const avgVar =
      samples.reduce((acc, s) => acc + colorDist(s.r, s.g, s.b, medR, medG, medB), 0) /
      Math.max(1, samples.length);
    const hardTol = Math.min(46, Math.max(20, avgVar * 1.45 + 14));
    const softTol = hardTol + 14;

    // BFS flood-fill strictly from image perimeter
    const visited = new Uint8Array(w * h);
    const bgMask = new Uint8Array(w * h); // 2 = sure bg, 1 = soft edge
    const queue = new Int32Array(w * h);
    let qHead = 0;
    let qTail = 0;

    const trySeed = (x: number, y: number) => {
      const idx = y * w + x;
      if (visited[idx]) return;
      const p = idx * 4;
      if ((d[p + 3] ?? 255) < 200) {
        visited[idx] = 1;
        bgMask[idx] = 2;
        queue[qTail++] = idx;
        return;
      }
      const dist = colorDist(d[p]!, d[p + 1]!, d[p + 2]!, medR, medG, medB);
      if (dist <= hardTol + 6) {
        visited[idx] = 1;
        bgMask[idx] = 2;
        queue[qTail++] = idx;
      }
    };

    for (let x = 0; x < w; x++) {
      trySeed(x, 0);
      trySeed(x, h - 1);
    }
    for (let y = 0; y < h; y++) {
      trySeed(0, y);
      trySeed(w - 1, y);
    }

    let removedCount = 0;
    while (qHead < qTail) {
      const idx = queue[qHead++]!;
      removedCount++;
      const cx = idx % w;
      const cy = (idx - cx) / w;
      const p0 = idx * 4;
      const r0 = d[p0]!;
      const g0 = d[p0 + 1]!;
      const b0 = d[p0 + 2]!;

      const neighbors = [
        cx > 0 ? idx - 1 : -1,
        cx < w - 1 ? idx + 1 : -1,
        cy > 0 ? idx - w : -1,
        cy < h - 1 ? idx + w : -1,
      ];

      for (const nIdx of neighbors) {
        if (nIdx < 0 || visited[nIdx]) continue;
        const np = nIdx * 4;
        if ((d[np + 3] ?? 255) < 200) {
          visited[nIdx] = 1;
          bgMask[nIdx] = 2;
          queue[qTail++] = nIdx;
          continue;
        }
        const distToMed = colorDist(d[np]!, d[np + 1]!, d[np + 2]!, medR, medG, medB);
        const distToPrev = colorDist(d[np]!, d[np + 1]!, d[np + 2]!, r0, g0, b0);
        if (distToMed <= hardTol || (distToMed <= softTol && distToPrev <= 14)) {
          visited[nIdx] = 1;
          bgMask[nIdx] = 2;
          queue[qTail++] = nIdx;
        } else if (distToMed <= softTol + 8) {
          visited[nIdx] = 1;
          bgMask[nIdx] = 1;
        }
      }
    }

    bgRemovedRatio = removedCount / (w * h);

    // Only apply cutout transparency if flood-fill safely removed background without eating the whole product
    if (bgRemovedRatio > 0.04 && bgRemovedRatio < 0.88) {
      for (let i = 0; i < w * h; i++) {
        const p = i * 4;
        if (bgMask[i] === 2) {
          d[p + 3] = 0;
        } else if (bgMask[i] === 1) {
          d[p + 3] = Math.round((d[p + 3] ?? 255) * 0.45);
        }
      }
      ctx.putImageData(imageData, 0, 0);
    }
  }

  // Subtle commercial clarity + lighting balance on the preserved subject
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const octx = out.getContext('2d');
  if (octx) {
    octx.filter = 'contrast(1.05) saturate(1.06) brightness(1.02)';
    octx.drawImage(work, 0, 0);
    octx.filter = 'none';
  }

  // Measure tight visible subject bounding box
  let minX = w;
  let minY = h;
  let maxX = 0;
  let maxY = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const alpha = d[(y * w + x) * 4 + 3] ?? 255;
      if (alpha > 32) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX <= minX || maxY <= minY) {
    minX = 0;
    minY = 0;
    maxX = w - 1;
    maxY = h - 1;
  }

  return { canvas: out, bbox: { minX, minY, maxX, maxY }, bgRemovedRatio };
}

function paintStudioBackdrop(ctx: CanvasRenderingContext2D, size: number, style: StudioImageStyle) {
  if (style === 'clean-white') {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, size, size);
    return;
  }

  if (style === 'lifestyle-studio') {
    // Warm sunlit wall + matte tabletop horizon
    const wallGrad = ctx.createLinearGradient(0, 0, size, size * 0.72);
    wallGrad.addColorStop(0, '#F6F2EB');
    wallGrad.addColorStop(1, '#E9E2D6');
    ctx.fillStyle = wallGrad;
    ctx.fillRect(0, 0, size, size * 0.68);

    const tableGrad = ctx.createLinearGradient(0, size * 0.68, 0, size);
    tableGrad.addColorStop(0, '#FAF8F4');
    tableGrad.addColorStop(1, '#EDE7DC');
    ctx.fillStyle = tableGrad;
    ctx.fillRect(0, size * 0.68, size, size * 0.32);

    // Subtle sunlit diagonal window light wash
    ctx.save();
    ctx.globalAlpha = 0.28;
    const beam = ctx.createLinearGradient(0, 0, size * 0.85, size * 0.85);
    beam.addColorStop(0, '#FFFFFF');
    beam.addColorStop(0.5, 'rgba(255,255,255,0)');
    ctx.fillStyle = beam;
    ctx.fillRect(0, 0, size, size);
    ctx.restore();
    return;
  }

  if (style === 'warm-editorial') {
    const bg = ctx.createRadialGradient(size * 0.45, size * 0.38, size * 0.08, size * 0.5, size * 0.55, size * 0.78);
    bg.addColorStop(0, '#F5EFE6');
    bg.addColorStop(0.6, '#E8DFD2');
    bg.addColorStop(1, '#D6CBB9');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, size, size);

    // Subtle stone tabletop plane
    ctx.fillStyle = 'rgba(255, 252, 246, 0.38)';
    ctx.fillRect(0, size * 0.72, size, size * 0.28);
    return;
  }

  // infographic-ready: clean warm cream canvas with calm right-hand callout space
  const cream = ctx.createLinearGradient(0, 0, size, size);
  cream.addColorStop(0, '#FAF8F4');
  cream.addColorStop(1, '#F1ECE2');
  ctx.fillStyle = cream;
  ctx.fillRect(0, 0, size, size);
}

export async function enhanceProductPhotoLocally(
  imageDataUrl: string,
  style: StudioImageStyle,
): Promise<string> {
  const img = await loadImage(imageDataUrl);
  const { canvas: subjectCanvas, bbox, bgRemovedRatio } = cutOutProductSubject(img);

  const SIZE = 1600;
  const finalCanvas = document.createElement('canvas');
  finalCanvas.width = SIZE;
  finalCanvas.height = SIZE;
  const ctx = finalCanvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable.');

  paintStudioBackdrop(ctx, SIZE, style);

  const subjW = Math.max(1, bbox.maxX - bbox.minX + 1);
  const subjH = Math.max(1, bbox.maxY - bbox.minY + 1);

  // Infographic layout offsets the real product neatly to the left; others center at 80% marketplace standard
  const isInfographic = style === 'infographic-ready';
  const maxBoxW = isInfographic ? SIZE * 0.54 : SIZE * 0.8;
  const maxBoxH = SIZE * 0.8;
  const fit = Math.min(maxBoxW / subjW, maxBoxH / subjH);
  const drawW = Math.round(subjW * fit);
  const drawH = Math.round(subjH * fit);
  const drawX = isInfographic
    ? Math.round(SIZE * 0.08 + (maxBoxW - drawW) / 2)
    : Math.round((SIZE - drawW) / 2);
  const drawY = Math.round((SIZE - drawH) / 2 - (style === 'clean-white' ? 0 : SIZE * 0.02));

  const hasCleanCutout = bgRemovedRatio > 0.04 && bgRemovedRatio < 0.88;

  // Grounded soft studio contact shadow beneath the product
  ctx.save();
  const shadowCx = drawX + drawW / 2;
  const shadowCy = drawY + drawH - Math.round(drawH * 0.02);
  const shadowRx = Math.round(drawW * 0.42);
  const shadowRy = Math.max(16, Math.round(drawH * 0.05));
  const shadowGrad = ctx.createRadialGradient(shadowCx, shadowCy, shadowRx * 0.1, shadowCx, shadowCy, shadowRx);
  shadowGrad.addColorStop(0, style === 'clean-white' ? 'rgba(20, 20, 19, 0.22)' : 'rgba(24, 20, 14, 0.28)');
  shadowGrad.addColorStop(0.55, 'rgba(20, 20, 19, 0.09)');
  shadowGrad.addColorStop(1, 'rgba(20, 20, 19, 0)');
  ctx.fillStyle = shadowGrad;
  ctx.beginPath();
  ctx.ellipse(shadowCx, shadowCy, shadowRx, shadowRy, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // If the original photo had a complex non-uniform background that couldn't be cleanly flood-filled,
  // frame the original product photo inside a crisp rounded studio card with soft elevation so zero pixels are damaged
  if (!hasCleanCutout) {
    ctx.save();
    const r = 36;
    ctx.shadowColor = 'rgba(20, 20, 19, 0.16)';
    ctx.shadowBlur = 48;
    ctx.shadowOffsetY = 20;
    ctx.beginPath();
    ctx.roundRect(drawX, drawY, drawW, drawH, r);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(drawX, drawY, drawW, drawH, r);
    ctx.clip();
    ctx.drawImage(subjectCanvas, bbox.minX, bbox.minY, subjW, subjH, drawX, drawY, drawW, drawH);
    ctx.restore();
  } else {
    ctx.drawImage(subjectCanvas, bbox.minX, bbox.minY, subjW, subjH, drawX, drawY, drawW, drawH);
  }

  return finalCanvas.toDataURL('image/png');
}
